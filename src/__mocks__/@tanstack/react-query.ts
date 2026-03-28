import { vi } from "vitest";

export const useQuery = vi.fn(() => ({
  data: undefined,
  isLoading: false,
  error: null,
}));

export const useMutation = vi.fn(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isLoading: false,
  error: null,
}));

export const useQueryClient = vi.fn(() => ({
  invalidateQueries: vi.fn(),
  refetchQueries: vi.fn(),
}));

export const QueryClient = vi.fn().mockImplementation(() => ({}));
export const QueryClientProvider = ({ children }: { children: React.ReactNode }) => children;
