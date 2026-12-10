#!/usr/bin/env node
// Prepare ios/App/App.xcodeproj/project.pbxproj for an iOS build:
// - stamps MARKETING_VERSION and CURRENT_PROJECT_VERSION from --tag vX.Y.Z
// - optionally registers GoogleService-Info.plist in Xcode Resources when --include-google-services is set

import { access, readFile, writeFile } from 'node:fs/promises';
import { parseVersion } from './version-utils.mjs';

const PBXPROJ = 'ios/App/App.xcodeproj/project.pbxproj';
const GOOGLE_PLIST_PATH = 'ios/App/App/GoogleService-Info.plist';
const GOOGLE_PLIST_FILE_REF = 'A1B2C3D42F00000100000001';
const GOOGLE_PLIST_BUILD_FILE = 'A1B2C3D42F00000100000002';

function fail(message) {
  throw new Error(message);
}

function parseArgs(argv) {
  const args = { includeGoogleServices: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) fail(`Unexpected argument "${token}".`);
    const key = token.slice(2);
    if (key === 'include-google-services') {
      args.includeGoogleServices = true;
      continue;
    }
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) fail(`Missing value for --${key}.`);
    args[key] = value;
    i += 1;
  }
  return args;
}

function registerGoogleServicePlist(content) {
  if (content.includes('GoogleService-Info.plist')) return content;

  const withBuildFile = content.replace(
    '/* Begin PBXBuildFile section */\n',
    `/* Begin PBXBuildFile section */\n\t\t${GOOGLE_PLIST_BUILD_FILE} /* GoogleService-Info.plist in Resources */ = {isa = PBXBuildFile; fileRef = ${GOOGLE_PLIST_FILE_REF} /* GoogleService-Info.plist */; };\n`,
  );
  const withFileRef = withBuildFile.replace(
    '/* Begin PBXFileReference section */\n',
    `/* Begin PBXFileReference section */\n\t\t${GOOGLE_PLIST_FILE_REF} /* GoogleService-Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = "GoogleService-Info.plist"; sourceTree = "<group>"; };\n`,
  );
  const withGroupChild = withFileRef.replace(
    '\t\t\t\t504EC3131FED79650016851F /* Info.plist */,\n',
    `\t\t\t\t504EC3131FED79650016851F /* Info.plist */,\n\t\t\t\t${GOOGLE_PLIST_FILE_REF} /* GoogleService-Info.plist */,\n`,
  );
  const withResource = withGroupChild.replace(
    '\t\t\t\t2FAD9763203C412B000D30F8 /* config.xml in Resources */,\n',
    `\t\t\t\t2FAD9763203C412B000D30F8 /* config.xml in Resources */,\n\t\t\t\t${GOOGLE_PLIST_BUILD_FILE} /* GoogleService-Info.plist in Resources */,\n`,
  );

  if (
    withBuildFile === content ||
    withFileRef === withBuildFile ||
    withGroupChild === withFileRef ||
    withResource === withGroupChild
  ) {
    fail(`Failed to register GoogleService-Info.plist in ${PBXPROJ}.`);
  }
  return withResource;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.tag && !args.includeGoogleServices) {
    fail('Provide --tag <vX.Y.Z> and/or --include-google-services.');
  }

  let content = await readFile(PBXPROJ, 'utf8');
  const summary = [];

  if (args.tag) {
    const { version, versionCode } = parseVersion(args.tag);
    const marketingMatches = content.match(/MARKETING_VERSION = [^;]+;/g) || [];
    const projectVersionMatches = content.match(/CURRENT_PROJECT_VERSION = [^;]+;/g) || [];
    if (marketingMatches.length === 0 || projectVersionMatches.length === 0) {
      fail(`Could not locate MARKETING_VERSION or CURRENT_PROJECT_VERSION in ${PBXPROJ}.`);
    }
    content = content
      .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`)
      .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${versionCode};`);
    summary.push(`MARKETING_VERSION=${version}, CURRENT_PROJECT_VERSION=${versionCode}`);
  }

  if (args.includeGoogleServices) {
    await access(GOOGLE_PLIST_PATH);
    content = registerGoogleServicePlist(content);
    summary.push('registered GoogleService-Info.plist');
  }

  await writeFile(PBXPROJ, content, 'utf8');
  process.stdout.write(`iOS build prepared: ${summary.join('; ')}\n`);
}

try {
  await main();
} catch (error) {
  process.stderr.write(`ERROR: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
