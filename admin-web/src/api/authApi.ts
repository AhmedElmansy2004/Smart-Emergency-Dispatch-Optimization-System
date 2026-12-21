import type { AuthResponse, LoginRequest } from '../types/auth';
import { ApiError, IS_MOCK_MODE, apiRequest } from './httpClient';

/**
 * POST /api/auth/login — Admin Web is strictly Sign-In ONLY.
 * Seeded ADMIN accounts authenticate here; Citizen/Operator roles are rejected from Admin Web.
 */
export async function loginAdmin(request: LoginRequest): Promise<AuthResponse> {
  if (IS_MOCK_MODE) {
    await new Promise((r) => setTimeout(r, 240));
    const email = request.email.trim().toLowerCase();
    const pass = request.password.trim();

    if (!email || !email.includes('@')) {
      throw new ApiError(400, 'Enter a valid seeded administrator email.');
    }
    if (pass.length < 4 || pass === 'wrong' || pass === 'invalid') {
      throw new ApiError(401, `Incorrect password for ${email}`);
    }
    if (email.includes('citizen') || email.includes('operator')) {
      throw new ApiError(403, 'Admin Web requires a seeded ADMIN account. Citizens & Operators use the mobile app.');
    }

    return {
      token: 'mock-jwt-admin-alexandria-session',
      userId: 'admin-001',
      name: 'Alexandria Dispatch Admin',
      role: 'ADMIN'
    };
  }

  const response = await apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(request)
  });

  if (response.role !== 'ADMIN') {
    throw new ApiError(403, 'Access denied. Admin Web is restricted to seeded ADMIN accounts.');
  }
  return response;
}
