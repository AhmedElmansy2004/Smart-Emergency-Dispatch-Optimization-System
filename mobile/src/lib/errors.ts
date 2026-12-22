import { ApiError } from './types';

/** A message that can be shown to the user for any error thrown by api.ts or the auth layer. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  // fetch throws a TypeError when the server can't be reached
  if (error instanceof TypeError) return "Couldn't reach the server. Check your connection and try again.";
  return 'Something went wrong. Please try again.';
}

/** Loose email check; the server does the real validation. */
export const looksLikeEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
