import PocketBase from 'pocketbase';
import dotenv from 'dotenv';

// Load the single .env file
dotenv.config();

// Get environment-specific configuration
const getDatabaseUrl = () => {
  const env = process.env.NODE_ENV || 'development';
  return env === 'production' 
    ? process.env.DATABASE_URL_PROD 
    : process.env.DATABASE_URL_DEV;
};

// Validate required environment variables
if (!process.env.DATABASE_URL_DEV) {
  throw new Error('DATABASE_URL_DEV must be defined in .env');
}

if (!process.env.PB_ADMIN_EMAIL || !process.env.PB_ADMIN_PASSWORD) {
  throw new Error('PB_ADMIN_EMAIL and PB_ADMIN_PASSWORD must be defined in .env');
}

if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL_PROD) {
  throw new Error('DATABASE_URL_PROD must be defined in .env for production');
}

// Initialize PocketBase
const DatabaseInstance = new PocketBase(getDatabaseUrl());

export const DatabaseUrl = (getDatabaseUrl() as string).replace(/\/$/, '');

// Fresh client per request: never share an auth store between users
export const createPB = () => new PocketBase(DatabaseUrl);

export const DatabaseConnect = async function () {
  try {
    await DatabaseInstance.health.check();

    // The backend acts as a PocketBase superuser; end users log in via separate clients (createPB)
    const adminLogin = () =>
      DatabaseInstance.collection('_superusers').authWithPassword(
        process.env.PB_ADMIN_EMAIL as string,
        process.env.PB_ADMIN_PASSWORD as string
      );
    await adminLogin();
    setInterval(() => {
      adminLogin().catch((e: any) => console.error('PocketBase admin re-login failed:', e.message));
    }, 6 * 60 * 60 * 1000);
    console.log(`Connected to PocketBase (${process.env.NODE_ENV || 'development'}) 🚀`);
  } catch (err: any) {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  }
};

export default DatabaseInstance;