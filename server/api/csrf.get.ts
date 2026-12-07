import { ensureCsrfToken } from '~~/server/utils/guest';

export default defineEventHandler(event => ({ csrfToken: ensureCsrfToken(event) }));
