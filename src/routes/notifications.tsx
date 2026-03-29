import { useNotificationsStore } from "@/stores/notifications.store";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";

export default function NotificationsPage() {
  const { threads } = useNotificationsStore();

  return (
    <div>
      <h1 className="text-xl font-semibold text-foreground mb-6 px-0">Notifications</h1>
      <NotificationCenter threads={threads} />
    </div>
  );
}
