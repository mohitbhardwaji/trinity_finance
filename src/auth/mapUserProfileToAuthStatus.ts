import type { UserProfile } from './api';

/** Maps `get-user` profile into `setAuthProfileStatus` payload. */
export function mapUserProfileToAuthStatus(profile: UserProfile) {
  return {
    userId: profile.id,
    persona: profile.role === 'lender' ? ('Lender' as const) : ('Borrower' as const),
    backendRole: profile.backend_role,
    onboardingCompleted: profile.onboarding_completed,
    isVerified: profile.is_verified,
    fullName: profile.name ?? undefined,
    email: profile.email ?? undefined,
    address: {
      home: profile.address.home ?? undefined,
      street: profile.address.street ?? undefined,
      landmark: profile.address.landmark ?? undefined,
      city: profile.address.city ?? undefined,
      state: profile.address.state ?? undefined,
      pincode: profile.address.pincode ?? undefined,
    },
  };
}
