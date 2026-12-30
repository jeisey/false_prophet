// npm run ios:add / ios:sync — thin wrappers that only do anything on macOS
// (Xcode is required). The iOS project is NOT generated on other systems.
//   node scripts/ios-cap.mjs add|sync
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, StepError, buildWeb, cap, log, main, packagedEnv, step } from './lib/android-common.mjs';

await main(async () => {
  const action = process.argv[2];
  if (action !== 'add' && action !== 'sync') throw new StepError('Usage: node scripts/ios-cap.mjs add|sync');
  if (process.platform !== 'darwin') {
    log(`ios:${action} skipped: the iOS project can only be generated and built on macOS with Xcode (this is ${process.platform}); nothing was changed.`);
    process.exitCode = 1;
    return;
  }
  const hasProject = existsSync(join(ROOT, 'ios'));
  if (action === 'add') {
    if (hasProject) {
      log('ios/ already exists — use "npm run ios:sync".');
      return;
    }
    step('Building web assets');
    await buildWeb();
    step('Generating the iOS project (cap add ios)');
    await cap(['add', 'ios'], { env: packagedEnv() });
    log('\nios/ created. Open it with "npx cap open ios"; set a signing team in Xcode to run on a device.');
    return;
  }
  if (!hasProject) throw new StepError('ios/ does not exist yet — run "npm run ios:add" first.');
  step('Building web assets');
  await buildWeb();
  step('Syncing the iOS project (cap sync ios, dev-server override stripped)');
  await cap(['sync', 'ios'], { env: packagedEnv() });
});
