import { createPB } from '../middlewares/database';

// Verifies the PocketBase JWT (signature + expiry) and returns the user record.
// Throws if the token is invalid or expired.
export const verifyToken = async (token: string) => {
  const pb = createPB();
  pb.authStore.save(token, null);
  const auth = await pb.collection('users').authRefresh();
  return auth.record;
};
