import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dockerfile = fs.readFileSync(path.join(project, 'Dockerfile'), 'utf8');

// This regression test checks the packaging error that made 5.0.0 crash on startup.
test('Docker runtime ships the shared service catalog required by server/ai.js', () => {
  const ai = fs.readFileSync(path.join(project, 'server', 'ai.js'), 'utf8');
  assert.match(ai, /from\s+["']\.\.\/src\/services\.js["']/);
  assert.ok(fs.existsSync(path.join(project, 'src', 'services.js')));
  assert.match(dockerfile, /^COPY --from=build \/app\/src\/services\.js \.\/src\/$/m);
});

test('Docker runtime ships the shared klantenbestand required by the server', () => {
  const index = fs.readFileSync(path.join(project, 'server', 'index.js'), 'utf8');
  assert.match(index, /from\s+["']\.\.\/src\/klanten\.js["']/);
  assert.match(dockerfile, /^COPY --from=build \/app\/src\/klanten\.js \.\/src\/$/m);
});

test('Docker build checks the runtime entry point before the image is delivered', () => {
  assert.match(dockerfile, /^COPY server \.\/server$/m);
  assert.match(dockerfile, /RUN node [^\n]*import\('\.\/server\/index\.js'\)/);
  assert.match(dockerfile, /^HEALTHCHECK /m);
});

test('version and exposed local Docker port remain consistent', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(project, 'package-lock.json'), 'utf8'));
  const compose = fs.readFileSync(path.join(project, 'docker-compose.yml'), 'utf8');
  assert.equal(pkg.version, '6.0.0');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.match(compose, /image: clearwork-industrieservice:6\.0\.0/);
  assert.match(compose, /"\$\{BIND:-127\.0\.0\.1\}:\$\{POORT:-8090\}:8080"/);
  assert.match(compose, /^name: industrie-service$/m);
});
