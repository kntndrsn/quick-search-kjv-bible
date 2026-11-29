import assert from 'node:assert/strict';
import test from 'node:test';
import { watchForUpdates } from '../src/update.js';

function worker(state) {
  const target = new EventTarget();
  target.state = state;
  target.messages = [];
  target.postMessage = (message) => target.messages.push(message);
  target.become = (next) => {
    target.state = next;
    target.dispatchEvent(new Event('statechange'));
  };
  return target;
}

function setup(t, { controller = {}, waiting = null } = {}) {
  const registration = new EventTarget();
  registration.waiting = waiting;
  registration.installing = null;
  registration.checks = 0;
  registration.update = async () => { registration.checks += 1; };
  const serviceWorker = new EventTarget();
  serviceWorker.controller = controller;
  const page = new EventTarget();
  page.visibilityState = 'visible';
  const calls = { ready: 0, reloads: 0 };
  let time = 0;
  const updates = watchForUpdates(registration, {
    serviceWorker,
    page,
    onUpdateReady: () => { calls.ready += 1; },
    reload: () => { calls.reloads += 1; },
    now: () => time
  });
  const env = {
    registration, serviceWorker, page, calls, updates,
    advance(ms) { time += ms; },
    resume() {
      page.visibilityState = 'visible';
      page.dispatchEvent(new Event('visibilitychange'));
    },
    controllerChange(next = {}) {
      serviceWorker.controller = next;
      serviceWorker.dispatchEvent(new Event('controllerchange'));
    }
  };
  t.after(() => updates.stop());
  return env;
}

test('an update already waiting at launch is offered and applied only when accepted', (t) => {
  const waiting = worker('installed');
  const { calls, updates, controllerChange } = setup(t, { waiting });
  assert.equal(calls.ready, 1);
  assert.deepEqual(waiting.messages, []);
  updates.apply();
  assert.deepEqual(waiting.messages, ['skip-waiting']);
  assert.equal(calls.reloads, 0, 'reload waits for the new worker to take control');
  controllerChange();
  controllerChange();
  assert.equal(calls.reloads, 1);
});

test('an update installed while open is offered once installation verifies it', (t) => {
  const { registration, calls } = setup(t);
  const next = worker('installing');
  registration.installing = next;
  registration.dispatchEvent(new Event('updatefound'));
  assert.equal(calls.ready, 0);
  registration.waiting = next;
  next.become('installed');
  assert.equal(calls.ready, 1);
});

test('the first install takes control without an update prompt or reload', (t) => {
  const { registration, calls, controllerChange } = setup(t, { controller: null });
  const first = worker('installing');
  registration.installing = first;
  registration.dispatchEvent(new Event('updatefound'));
  first.become('installed');
  controllerChange();
  assert.equal(calls.ready, 0);
  assert.equal(calls.reloads, 0);
  controllerChange();
  assert.equal(calls.reloads, 1, 'later controller changes are updates');
});

test('resuming the app checks for deploys at most once a minute and tolerates offline failures', async (t) => {
  const { registration, page, advance, resume } = setup(t);
  resume();
  assert.equal(registration.checks, 0, 'launch already checked during navigation');
  advance(60_000);
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(registration.checks, 0);
  resume();
  assert.equal(registration.checks, 1);
  resume();
  assert.equal(registration.checks, 1);
  advance(60_000);
  const warn = console.warn;
  let warned = 0;
  console.warn = () => { warned += 1; };
  registration.update = async () => { registration.checks += 1; throw new TypeError('offline'); };
  resume();
  await new Promise((resolve) => setImmediate(resolve));
  console.warn = warn;
  assert.equal(registration.checks, 2);
  assert.equal(warned, 1);
});

test('accepting with no waiting worker reloads instead of doing nothing', (t) => {
  const { calls, updates } = setup(t);
  updates.apply();
  updates.apply();
  assert.equal(calls.reloads, 1);
});

const tick = () => new Promise((resolve) => setImmediate(resolve));

test('a manual check reports up to date, a verified update, or a failed download', async (t) => {
  const { registration, calls, updates } = setup(t);
  assert.equal(await updates.checkNow(), 'current');
  assert.equal(registration.checks, 1, 'manual checks ignore the resume throttle');

  const next = worker('installing');
  registration.update = async () => { registration.installing = next; };
  let downloading = 0;
  const result = updates.checkNow({ onDownloading: () => { downloading += 1; } });
  await tick();
  assert.equal(downloading, 1);
  registration.installing = null;
  registration.waiting = next;
  next.become('installed');
  assert.equal(await result, 'ready');
  assert.ok(calls.ready >= 1);

  const broken = worker('installing');
  registration.waiting = null;
  registration.update = async () => { registration.installing = broken; };
  const failing = updates.checkNow();
  await tick();
  broken.become('redundant');
  assert.equal(await failing, 'failed');
});

test('a manual check brings back the update bar after Later', async (t) => {
  const { calls, updates } = setup(t, { waiting: worker('installed') });
  assert.equal(calls.ready, 1);
  assert.equal(await updates.checkNow(), 'ready');
  assert.equal(calls.ready, 2);
});

test('a slow download frees the button and still offers the update once verified', async (t) => {
  const { registration, calls, updates } = setup(t);
  const slow = worker('installing');
  registration.update = async () => {
    registration.installing = slow;
    registration.dispatchEvent(new Event('updatefound'));
  };
  assert.equal(await updates.checkNow({ installWait: 5 }), 'downloading');
  assert.equal(calls.ready, 0);
  registration.waiting = slow;
  slow.become('installed');
  assert.equal(calls.ready, 1);
});

test('a manual check while offline reports failure', async (t) => {
  const { registration, updates } = setup(t);
  registration.update = async () => { throw new TypeError('offline'); };
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(await updates.checkNow(), 'failed');
  } finally {
    console.warn = warn;
  }
});