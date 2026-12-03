import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import { connectDb, disconnectDb, prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { passwordSchema } from '../validation/schemas.js';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

let email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
let password = process.env.ADMIN_PASSWORD || '';
let rl;

if (!email || !password) {
  if (!input.isTTY) {
    fail('Set ADMIN_EMAIL and ADMIN_PASSWORD to create an admin without a prompt.');
    process.exit(1);
  }
  rl = readline.createInterface({ input, output });
  if (!email) email = (await rl.question('Admin email: ')).trim().toLowerCase();
  if (!password) {
    password = await rl.question('Admin password (visible as you type, min 12, letter and number): ');
  }
  rl.close();
}

if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  fail('Enter a valid email address.');
  process.exit(1);
}

const passwordCheck = passwordSchema.safeParse(password);
if (!passwordCheck.success) {
  fail(passwordCheck.error.issues[0]?.message || 'Password is too weak.');
  process.exit(1);
}

await connectDb();
const existing = await prisma.admin.findFirst({ where: { email }, select: { id: true } });
if (existing) {
  await disconnectDb();
  fail('An admin with that email already exists.');
  process.exit(1);
}

await prisma.admin.create({
  data: { email, passwordHash: await bcrypt.hash(password, env.bcryptRounds) }
});
await disconnectDb();
console.log('Admin created. Sign in on the admin panel (frontend /admin/).');
