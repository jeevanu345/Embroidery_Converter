/**
 * CLI tool to test a job end-to-end.
 * Usage: npx ts-node src/scripts/testJob.ts <path-to-image>
 */
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';
import axios from 'axios';

const API_BASE = process.env['API_URL'] || 'http://localhost:4000/api';
const TEST_EMAIL = 'free@test.com';
const TEST_PASSWORD = 'password123';

interface JobResult {
  jobId: string;
  status: string;
}

interface Job {
  id: string;
  status: string;
  output_preview_url?: string;
  stitch_count?: number;
}

async function main(): Promise<void> {
  const imagePath = process.argv[2];
  if (!imagePath) {
    console.error('Usage: npx ts-node src/scripts/testJob.ts <path-to-image>');
    process.exit(1);
  }

  if (!fs.existsSync(imagePath)) {
    console.error(`File not found: ${imagePath}`);
    process.exit(1);
  }

  console.log('🔐 Logging in as free@test.com...');
  const loginRes = await axios.post(`${API_BASE}/auth/login`, {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  }, { withCredentials: true });

  const cookies = loginRes.headers['set-cookie'];
  const cookieHeader = Array.isArray(cookies) ? cookies.join('; ') : cookies || '';

  console.log('✅ Logged in');

  console.log('📤 Uploading design...');
  const form = new FormData();
  form.append('image', fs.createReadStream(imagePath));
  form.append('fabric_type', 'cotton');
  form.append('stitch_density', '4.0');
  form.append('max_colors', '8');

  const uploadRes = await axios.post(`${API_BASE}/jobs/`, form, {
    headers: {
      ...form.getHeaders(),
      Cookie: cookieHeader,
    },
  });

  const { jobId } = uploadRes.data.data as JobResult;
  console.log(`✅ Job created: ${jobId}`);
  console.log('⏳ Waiting for processing...');

  // Poll for completion
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 2000));

    const jobRes = await axios.get(`${API_BASE}/jobs/${jobId}`, {
      headers: { Cookie: cookieHeader },
    });

    const job = jobRes.data.data as Job;
    const status = job.status;
    console.log(`  [${new Date().toISOString().slice(11, 19)}] Status: ${status}`);

    if (status === 'complete') {
      console.log('✅ Job complete!');
      console.log(`   Stitches: ${job.stitch_count?.toLocaleString() || 'N/A'}`);

      // Download
      const dlRes = await axios.get(`${API_BASE}/jobs/${jobId}/download`, {
        headers: { Cookie: cookieHeader },
      });

      const { url, filename } = dlRes.data.data as { url: string; filename: string };
      console.log(`📥 Downloading ${filename}...`);

      const dlStream = await axios.get(url, { responseType: 'stream' });
      const outDir = path.resolve(process.cwd(), 'test-output');
      if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

      const outPath = path.join(outDir, filename);
      const writer = fs.createWriteStream(outPath);
      dlStream.data.pipe(writer);

      await new Promise<void>((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
      });

      console.log(`✅ DST file saved to ${outPath}`);
      process.exit(0);
    } else if (status === 'failed') {
      console.error('❌ Job failed');
      process.exit(1);
    }
  }

  console.error('❌ Timed out waiting for job (2 minutes)');
  process.exit(1);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
