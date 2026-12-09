/**
 * Maintenance (run on the server, like the migrations): changes the email of an internal user, encrypted and hashed
 * as the API does. Used for accounts created by the seed, which have no screen to change their email.
 *   node user-email.cjs <current email> <new email>
 * Every account with the current email changes (one per audit entity); it stops if the new email already exists in
 * the same audit entity. Logged in auditLogs (`user.email_changed`, without the emails).
 */
import mongoose from 'mongoose';
import { emailSchema } from '@smartaudit/shared';
import { connectDb } from './bootstrap';
import { loadConfig } from './config';
import { FieldCrypto } from './lib/crypto';
import { AuditLog, User } from './models';

export async function changeUserEmail(crypto: FieldCrypto, current: string, next: string): Promise<number> {
  const from = emailSchema.parse(current);
  const to = emailSchema.parse(next);
  const users = await User.find({ emailHash: crypto.hash(from) });
  if (users.length === 0) throw new Error('No user has the current email');
  for (const u of users) {
    if (await User.exists({ emailHash: crypto.hash(to), auditEntityId: u.auditEntityId ?? null, _id: { $ne: u._id } })) {
      throw new Error('The new email already exists in the same audit entity');
    }
  }
  for (const u of users) {
    u.set({ emailEncrypted: crypto.encrypt(to), emailHash: crypto.hash(to) });
    await u.save();
    await AuditLog.create({ action: 'user.email_changed', resourceType: 'user', resourceId: String(u._id), auditEntityId: u.auditEntityId ?? null, meta: { via: 'cli', role: u.role } });
  }
  return users.length;
}

async function main() {
  const [current, next] = process.argv.slice(2);
  if (!current || !next) throw new Error('Usage: node user-email.cjs <current email> <new email>');
  const config = loadConfig({ ...process.env, LLM_PROVIDER: 'mock' });
  await connectDb(config.mongoUrl);
  const n = await changeUserEmail(new FieldCrypto(config.fieldEncryptionKey, config.emailHashKey), current, next);
  console.warn(`email changed for ${n} account(s)`);
  await mongoose.disconnect();
}

if (typeof require !== 'undefined' && require.main === module) {
  main().catch(async (err) => {
    console.error(`✘ ${(err as Error).message}`);
    await mongoose.disconnect();
    process.exit(1);
  });
}
