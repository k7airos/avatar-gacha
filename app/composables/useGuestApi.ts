interface GuestFetchOptions {
  method?: 'POST' | 'PATCH' | 'DELETE';
  body?: Record<string, unknown>;
}

export function guestErrorMessage(error: unknown, fallback: string) {
  const data = error as { data?: { statusMessage?: string; message?: string }; statusMessage?: string };
  return data?.data?.statusMessage || data?.data?.message || data?.statusMessage || fallback;
}

export function useGuestApi() {
  const csrfToken = useState('guest-csrf-token', () => '');

  // 所有写请求统一携带双重提交 CSRF 令牌。
  async function ensureCsrf() {
    if (csrfToken.value) return csrfToken.value;
    const response = await $fetch<{ csrfToken: string }>('/api/csrf');
    csrfToken.value = response.csrfToken;
    return csrfToken.value;
  }

  async function guestFetch<T>(path: string, options: GuestFetchOptions = {}) {
    const token = await ensureCsrf();
    return $fetch<T>(path, {
      method: options.method || 'POST',
      body: options.body,
      headers: { 'X-CSRF-Token': token },
    });
  }

  return { guestFetch };
}
