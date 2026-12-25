import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import { MAX_PASSWORD, MIN_PASSWORD } from '../account-form.ts';
import { authAccounts, authRateLimits, authSessions, authVerifications, users } from './db/schema.ts';
import type { Database } from './db/types.ts';

/** Alamat IP pengunjung, diisi oleh server sendiri sehingga tidak bisa dipalsukan dari luar. */
export const IP_HEADER = 'x-ritma-ip';

const DAY = 60 * 60 * 24;

export function createAuth(db: Database, { origin, secret }: { origin: string; secret: string }) {
	return betterAuth({
		appName: 'Ritma',
		baseURL: origin,
		secret,
		database: drizzleAdapter(db, {
			provider: 'pg',
			schema: {
				user: users,
				session: authSessions,
				account: authAccounts,
				verification: authVerifications,
				rateLimit: authRateLimits
			}
		}),
		emailAndPassword: {
			enabled: true,
			minPasswordLength: MIN_PASSWORD,
			maxPasswordLength: MAX_PASSWORD
		},
		session: { expiresIn: 30 * DAY, updateAge: DAY },
		rateLimit: {
			enabled: true,
			// Di Vercel server bisa lebih dari satu, jadi hitungannya harus dibagi lewat database.
			storage: 'database',
			customRules: {
				'/sign-in/email': { window: 60, max: 10 },
				'/sign-up/email': { window: 600, max: 10 }
			}
		},
		advanced: {
			useSecureCookies: origin.startsWith('https:'),
			ipAddress: { ipAddressHeaders: [IP_HEADER] }
		},
		telemetry: { enabled: false }
	});
}

export type Auth = ReturnType<typeof createAuth>;
