import {existsSync} from 'node:fs';
import path from 'node:path';

export function withJava(repoRoot, environment) {
  const javaHome = environment.JAVA_HOME || vfoxJavaHome(repoRoot);
  if (!javaHome) {
    throw new Error(
      'No Java found for the agents: JAVA_HOME is not set and .vfox/sdks/java is missing. Run `vfox install` in the repository root.',
    );
  }
  const pathKey = Object.keys(environment).find((key) => key.toLowerCase() === 'path') ?? 'PATH';
  const javaBin = path.join(javaHome, 'bin');
  return {
    ...environment,
    JAVA_HOME: javaHome,
    [pathKey]: `${javaBin}${path.delimiter}${environment[pathKey] ?? ''}`,
  };
}

function vfoxJavaHome(repoRoot) {
  const projectJava = path.join(repoRoot, '.vfox', 'sdks', 'java');
  return existsSync(projectJava) ? projectJava : null;
}
