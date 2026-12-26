import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import mongoose from 'mongoose';
import { provisionSuperAdmin } from './provision-super-admin.js';

async function promptForCredentials() {
  let hideInput = false;
  const terminalOutput = new Writable({
    write(chunk, _encoding, callback) {
      if (hideInput) {
        callback();
      } else {
        stdout.write(chunk, callback);
      }
    },
  });
  const prompt = createInterface({ input: stdin, output: terminalOutput, terminal: true, historySize: 0 });
  const abort = new AbortController();
  prompt.once('close', () => abort.abort());
  prompt.once('SIGINT', () => prompt.close());

  async function hiddenQuestion(label: string): Promise<string> {
    stdout.write(label);
    hideInput = true;
    try {
      return await prompt.question('', { signal: abort.signal });
    } finally {
      stdout.write('\n');
      hideInput = false;
    }
  }

  try {
    const name = await prompt.question('Name: ', { signal: abort.signal });
    const email = await prompt.question('Email: ', { signal: abort.signal });
    const phoneNumber = await prompt.question('Phone number: ', { signal: abort.signal });
    const password = await hiddenQuestion('Password (hidden): ');
    const confirmation = await hiddenQuestion('Confirm password (hidden): ');
    return { name, email, phoneNumber, password, confirmation };
  } finally {
    prompt.close();
  }
}

async function main(): Promise<void> {
  if (!stdin.isTTY || !stdout.isTTY || process.argv.length !== 2) {
    console.error('Run npm run create-super-admin in an interactive terminal and enter credentials at the prompts.');
    process.exitCode = 1;
    return;
  }

  const credentials = await promptForCredentials().catch(() => null);
  if (!credentials || credentials.password !== credentials.confirmation) {
    console.error(credentials ? 'Passwords do not match. Run the command again.' : 'Super Admin creation cancelled.');
    process.exitCode = 1;
    return;
  }

  let connected = false;
  try {
    console.log('Connecting to MongoDB...');
    const { connectDatabase } = await import('../config/database.js');
    await connectDatabase({ serverSelectionTimeoutMS: 10_000 });
    connected = true;
    console.log('Checking the user email index and provisioning the account...');
    const result = await provisionSuperAdmin(credentials);
    if (result.created) {
      console.log(result.message);
    } else {
      console.error(result.message);
      process.exitCode = 1;
    }
  } catch {
    console.error(connected
      ? 'MongoDB connected, but provisioning could not be confirmed. Check user collection permissions and the unique email index.'
      : 'Could not connect to MongoDB. Check MONGODB_URI in backend/.env, database credentials, and network access.');
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
    } catch {
      console.error('Could not close the MongoDB connection cleanly.');
      process.exitCode = 1;
    }
  }
}

void main();
