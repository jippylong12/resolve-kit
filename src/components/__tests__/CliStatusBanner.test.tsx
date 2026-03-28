import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { CliStatusBanner } from "../CliStatusBanner";

const mockDismissGh = vi.fn();
const mockDismissClaude = vi.fn();

vi.mock("../../stores/cli.store", () => ({
  useCliStore: vi.fn(() => ({
    gh: { found: true, path: "/usr/bin/gh", auth_ok: true },
    claude: { found: true, path: "/usr/bin/claude", auth_ok: null },
    loading: false,
    ghBannerDismissed: false,
    claudeBannerDismissed: false,
    dismissGhBanner: mockDismissGh,
    dismissClaudeBanner: mockDismissClaude,
  })),
}));

import { useCliStore } from "../../stores/cli.store";

function setMockStore(overrides = {}) {
  (useCliStore as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
    gh: { found: true, path: "/usr/bin/gh", auth_ok: true },
    claude: { found: true, path: "/usr/bin/claude", auth_ok: null },
    loading: false,
    ghBannerDismissed: false,
    claudeBannerDismissed: false,
    dismissGhBanner: mockDismissGh,
    dismissClaudeBanner: mockDismissClaude,
    ...overrides,
  });
}

describe("CliStatusBanner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setMockStore();
  });

  it("renders nothing when both CLIs found", () => {
    const { container } = render(<CliStatusBanner />);
    expect(container.firstChild).toBeNull();
  });

  it("shows gh missing banner with correct copy", () => {
    setMockStore({ gh: { found: false, path: null, auth_ok: null } });
    render(<CliStatusBanner />);
    expect(
      screen.getByText(/GitHub CLI not found — install gh to enable all features/i)
    ).toBeInTheDocument();
    expect(screen.getByText("View install guide")).toBeInTheDocument();
  });

  it("shows claude missing banner with correct copy", () => {
    setMockStore({ claude: { found: false, path: null, auth_ok: null } });
    render(<CliStatusBanner />);
    expect(
      screen.getByText(/Claude CLI not found — optional/i)
    ).toBeInTheDocument();
  });

  it("calls dismissGhBanner when dismiss button clicked", () => {
    setMockStore({ gh: { found: false, path: null, auth_ok: null } });
    render(<CliStatusBanner />);
    fireEvent.click(screen.getByLabelText("Dismiss GitHub CLI warning"));
    expect(mockDismissGh).toHaveBeenCalled();
  });

  it("renders nothing when banners are dismissed", () => {
    setMockStore({
      gh: { found: false, path: null, auth_ok: null },
      claude: { found: false, path: null, auth_ok: null },
      ghBannerDismissed: true,
      claudeBannerDismissed: true,
    });
    const { container } = render(<CliStatusBanner />);
    expect(container.firstChild).toBeNull();
  });
});
