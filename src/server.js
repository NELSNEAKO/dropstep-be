import { app } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { ensureUploadDir } from './services/imageService.js';

await connectDb();
await ensureUploadDir();

app.listen(env.port, () => {
  console.log(`Drop Step listening on http://localhost:${env.port}`);
});
