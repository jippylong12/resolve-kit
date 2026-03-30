use serde::Serialize;
use sqlx::SqlitePool;
use tauri::{AppHandle, Manager};

fn get_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    app.try_state::<SqlitePool>()
        .map(|s| s.inner().clone())
        .ok_or_else(|| "DB pool not initialized".to_string())
}

// ── Output types (all flat — specta rc.21 limitation) ──────────────────────

#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct VelocityPoint {
    pub bucket: String, // "YYYY-WW" week bucket
    pub opened: i32,
    pub closed: i32,
}

#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct TimeToCloseStat {
    pub avg_days: f64,
    pub sample_count: i32,
}

#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct LabelStat {
    pub name: String,
    pub color: String,
    pub issue_count: i32,
}

#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct PersonalStats {
    pub streak_days: i32,
    pub issues_resolved: i32,
    pub sessions_completed: i32,
}

#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct ResolutionStats {
    pub total_issues: i32,
    pub open: i32,
    pub in_progress: i32,
    pub complete: i32,
    pub not_viable: i32,
    pub prs_created: i32,
}

// ── Commands ───────────────────────────────────────────────────────────────

/// ANAL-01: Issue velocity bucketed by ISO week.
/// days: 7 | 30 | 90 | -1 (all time, -1 → no date filter)
#[tauri::command]
#[specta::specta]
pub async fn get_velocity(
    app: AppHandle,
    project_id: String,
    days: i32,
) -> Result<Vec<VelocityPoint>, String> {
    let pool = get_pool(&app)?;
    // Compute cutoff: -1 means epoch 0 (all time)
    let cutoff: i32 = if days < 0 {
        0
    } else {
        chrono::Utc::now().timestamp() as i32 - days * 86400
    };

    let rows = sqlx::query(
        r#"
        SELECT
          strftime('%Y-%W', datetime(created_at, 'unixepoch')) AS bucket,
          COUNT(*) AS cnt,
          'opened' AS kind
        FROM issues
        WHERE project_id = ? AND created_at >= ?
        GROUP BY bucket

        UNION ALL

        SELECT
          strftime('%Y-%W', datetime(closed_at, 'unixepoch')) AS bucket,
          COUNT(*) AS cnt,
          'closed' AS kind
        FROM issues
        WHERE project_id = ?
          AND closed_at IS NOT NULL
          AND closed_at >= ?
        GROUP BY bucket
        ORDER BY bucket ASC
        "#,
    )
    .bind(&project_id)
    .bind(cutoff)
    .bind(&project_id)
    .bind(cutoff)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())?;

    // Merge opened/closed into per-bucket VelocityPoint using a BTreeMap
    let mut map: std::collections::BTreeMap<String, VelocityPoint> =
        std::collections::BTreeMap::new();
    for row in rows {
        use sqlx::Row;
        let bucket: String = row.try_get("bucket").unwrap_or_default();
        let cnt: i32 = row.try_get("cnt").unwrap_or(0);
        let kind: String = row.try_get("kind").unwrap_or_default();
        let entry = map.entry(bucket.clone()).or_insert(VelocityPoint {
            bucket: bucket.clone(),
            opened: 0,
            closed: 0,
        });
        match kind.as_str() {
            "opened" => entry.opened += cnt,
            "closed" => entry.closed += cnt,
            _ => {}
        }
    }
    Ok(map.into_values().collect())
}

/// ANAL-02: Average time-to-close for a project.
/// Note: Only issues with closed_at IS NOT NULL are counted.
/// If the local cache has no closed issues (Phase 2 synced open-only),
/// returns avg_days=0 and sample_count=0.
#[tauri::command]
#[specta::specta]
pub async fn get_time_to_close(
    app: AppHandle,
    project_id: String,
) -> Result<TimeToCloseStat, String> {
    let pool = get_pool(&app)?;
    let row = sqlx::query(
        r#"
        SELECT
          COALESCE(AVG(CAST(closed_at - created_at AS REAL)), 0.0) AS avg_secs,
          COUNT(*) AS sample_count
        FROM issues
        WHERE project_id = ?
          AND state = 'CLOSED'
          AND closed_at IS NOT NULL
        "#,
    )
    .bind(&project_id)
    .fetch_one(&pool)
    .await
    .map_err(|e| e.to_string())?;

    use sqlx::Row;
    let avg_secs: f64 = row.try_get("avg_secs").unwrap_or(0.0);
    let sample_count: i32 = row.try_get("sample_count").unwrap_or(0);

    Ok(TimeToCloseStat {
        avg_days: avg_secs / 86400.0,
        sample_count,
    })
}

/// ANAL-03: Label distribution for a project (top 20 by issue count).
#[tauri::command]
#[specta::specta]
pub async fn get_label_distribution(
    app: AppHandle,
    project_id: String,
) -> Result<Vec<LabelStat>, String> {
    let pool = get_pool(&app)?;
    let rows = sqlx::query(
        r#"
        SELECT l.name, l.color, COUNT(il.issue_id) AS issue_count
        FROM labels l
        JOIN issue_labels il ON l.id = il.label_id
        JOIN issues i ON il.issue_id = i.id
        WHERE l.project_id = ?
        GROUP BY l.id, l.name, l.color
        ORDER BY issue_count DESC
        LIMIT 20
        "#,
    )
    .bind(&project_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())?;

    use sqlx::Row;
    Ok(rows
        .into_iter()
        .map(|r| LabelStat {
            name: r.try_get("name").unwrap_or_default(),
            color: r.try_get("color").unwrap_or_default(),
            issue_count: r.try_get("issue_count").unwrap_or(0),
        })
        .collect())
}

/// ANAL-05: Personal contribution stats across all projects.
/// streak_days: consecutive days with at least one completed session ending today or yesterday.
/// issues_resolved: distinct issues with at least one completed session.
/// sessions_completed: total sessions with ended_at IS NOT NULL.
#[tauri::command]
#[specta::specta]
pub async fn get_personal_stats(app: AppHandle) -> Result<PersonalStats, String> {
    let pool = get_pool(&app)?;

    // Issues resolved and sessions completed
    let counts = sqlx::query(
        r#"
        SELECT
          COUNT(DISTINCT issue_id) AS issues_resolved,
          COUNT(*) AS sessions_completed
        FROM work_sessions
        WHERE ended_at IS NOT NULL
        "#,
    )
    .fetch_one(&pool)
    .await
    .map_err(|e| e.to_string())?;

    // Streak: consecutive-day CTE (from RESEARCH.md Pattern 3)
    let streak_row = sqlx::query(
        r#"
        WITH daily AS (
          SELECT DISTINCT date(started_at, 'unixepoch') AS day
          FROM work_sessions
          WHERE ended_at IS NOT NULL
        ),
        numbered AS (
          SELECT day,
                 ROW_NUMBER() OVER (ORDER BY day DESC) AS rn
          FROM daily
        ),
        grouped AS (
          SELECT day,
                 date(day, '+' || rn || ' days') AS grp
          FROM numbered
        ),
        streaks AS (
          SELECT grp, COUNT(*) AS streak_len, MIN(day) AS start_day
          FROM grouped
          GROUP BY grp
        )
        SELECT COALESCE(MAX(streak_len), 0) AS streak_len
        FROM streaks
        WHERE date(start_day, '+' || streak_len || ' days') >= date('now', '-1 day')
        "#,
    )
    .fetch_one(&pool)
    .await
    .map_err(|e| e.to_string())?;

    use sqlx::Row;
    let issues_resolved: i32 = counts.try_get("issues_resolved").unwrap_or(0);
    let sessions_completed: i32 = counts.try_get("sessions_completed").unwrap_or(0);
    let streak_days: i32 = streak_row.try_get("streak_len").unwrap_or(0);

    Ok(PersonalStats {
        streak_days,
        issues_resolved,
        sessions_completed,
    })
}

/// Resolution breakdown stats for a project (or all projects if project_id is empty).
#[tauri::command]
#[specta::specta]
pub async fn get_resolution_stats(
    app: AppHandle,
    project_id: String,
) -> Result<ResolutionStats, String> {
    let pool = get_pool(&app)?;

    let (where_clause, bind_val) = if project_id.is_empty() {
        ("1=1".to_string(), None)
    } else {
        ("project_id = ?".to_string(), Some(project_id))
    };

    let sql = format!(
        r#"
        SELECT
          COUNT(*) AS total_issues,
          SUM(CASE WHEN resolution = 'pending' THEN 1 ELSE 0 END) AS open,
          SUM(CASE WHEN resolution = 'in_progress' THEN 1 ELSE 0 END) AS in_progress,
          SUM(CASE WHEN resolution = 'complete' THEN 1 ELSE 0 END) AS complete,
          SUM(CASE WHEN resolution = 'not_viable' THEN 1 ELSE 0 END) AS not_viable
        FROM issues
        WHERE {}
        "#,
        where_clause
    );

    let mut q = sqlx::query(&sql);
    if let Some(ref id) = bind_val {
        q = q.bind(id);
    }

    let row = q.fetch_one(&pool).await.map_err(|e| e.to_string())?;

    // Count PRs: branches matching issue-N pattern that have PRs
    // For now, count issues with claude_session_id + complete resolution as proxy
    let pr_sql = format!(
        r#"
        SELECT COUNT(*) AS cnt
        FROM issues
        WHERE resolution = 'complete' AND claude_session_id IS NOT NULL AND {}
        "#,
        if bind_val.is_some() { "project_id = ?" } else { "1=1" }
    );

    let mut pq = sqlx::query(&pr_sql);
    if let Some(ref id) = bind_val {
        pq = pq.bind(id);
    }

    let pr_row = pq.fetch_one(&pool).await.map_err(|e| e.to_string())?;

    use sqlx::Row;
    Ok(ResolutionStats {
        total_issues: row.try_get("total_issues").unwrap_or(0),
        open: row.try_get("open").unwrap_or(0),
        in_progress: row.try_get("in_progress").unwrap_or(0),
        complete: row.try_get("complete").unwrap_or(0),
        not_viable: row.try_get("not_viable").unwrap_or(0),
        prs_created: pr_row.try_get("cnt").unwrap_or(0),
    })
}

#[cfg(test)]
mod tests {
    // Unit tests verify struct layout and default values.
    // Integration tests against a live pool run via `cargo test` with a test DB.

    use super::*;

    #[test]
    fn velocity_point_fields_exist() {
        let vp = VelocityPoint {
            bucket: "2026-12".to_string(),
            opened: 3,
            closed: 1,
        };
        assert_eq!(vp.bucket, "2026-12");
        assert_eq!(vp.opened, 3);
        assert_eq!(vp.closed, 1);
    }

    #[test]
    fn time_to_close_zero_default() {
        let stat = TimeToCloseStat {
            avg_days: 0.0,
            sample_count: 0,
        };
        assert_eq!(stat.avg_days, 0.0);
        assert_eq!(stat.sample_count, 0);
    }

    #[test]
    fn label_stat_fields_exist() {
        let ls = LabelStat {
            name: "bug".to_string(),
            color: "d73a4a".to_string(),
            issue_count: 5,
        };
        assert_eq!(ls.name, "bug");
        assert_eq!(ls.issue_count, 5);
    }

    #[test]
    fn personal_stats_zero_default() {
        let ps = PersonalStats {
            streak_days: 0,
            issues_resolved: 0,
            sessions_completed: 0,
        };
        assert_eq!(ps.streak_days, 0);
        assert_eq!(ps.issues_resolved, 0);
        assert_eq!(ps.sessions_completed, 0);
    }
}
