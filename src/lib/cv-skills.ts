/*
 * What each skill's box on /cv says and draws. One sentence per skill, and
 * nothing in it that cv.ts or a case study does not already say. Where a skill
 * was used comes from the `uses` lists in cv.ts, not from here.
 */
export type CodeLine = [text: string, tone?: 'key' | 'dim'][];
export type SkillArt =
  | { code: CodeLine[] }
  | { flow: [string, string, string] }
  | { art: 'pods' | 'loop' | 'signals' | 'logs' | 'radar' };

export const skillBox: Record<string, { note: string } & SkillArt> = {
  python: {
    note: 'What most of my backend and machine learning work is written in.',
    code: [
      [['def ', 'key'], ['approve(member):']],
      [['    if not ', 'key'], ['member.verified:']],
      [['        return ', 'key'], ['WAITING']],
      [['    return ', 'key'], ['member.open()']],
    ],
  },
  sql: {
    note: 'From the Database Systems module of my degree.',
    code: [
      [['SELECT ', 'key'], ['name, '], ['COUNT', 'key'], ['(*)']],
      [['FROM ', 'key'], ['orders']],
      [['JOIN ', 'key'], ['customers '], ['USING ', 'key'], ['(id)']],
      [['GROUP BY ', 'key'], ['name;']],
    ],
  },
  typescript: {
    note: 'This whole site, including the box you are reading.',
    code: [
      [['const ', 'key'], ['skill = pick(id);']],
      [['if ', 'key'], ['(!skill) '], ['return ', 'key'], ['null;']],
      [['return ', 'key'], ['<Box of={skill} />;']],
    ],
  },
  swift: {
    note: 'An iOS app I built during the Volinor internship.',
    code: [
      [['struct ', 'key'], ['Reading: Codable {']],
      [['  let ', 'key'], ['time: Double']],
      [['  let ', 'key'], ['tilt: SIMD3<Double>']],
      [['}']],
    ],
  },
  dart: {
    note: 'The language of AimTrace, whose sensor data pipeline I built.',
    code: [
      [['sensor.readings.listen((r) {']],
      [['  trace.add(r.tilt);']],
      [['  setState', 'key'], ['(() {});']],
      [['});']],
    ],
  },
  csharp: {
    note: 'The plugin side of my CS2 server tool.',
    code: [
      [['[GameEventHandler]', 'dim']],
      [['HookResult ', 'key'], ['OnSpawn(Spawn e) {']],
      [['  GiveAwp(e.Player);']],
      [['  return ', 'key'], ['HookResult.Continue; }']],
    ],
  },
  django: {
    note: 'Around 90% of the backend behind volinor.com, with rules kept out of the views.',
    flow: ['View', 'Service', 'Model'],
  },
  fastapi: { note: 'The service that runs my subtitle generator.', flow: ['Upload', 'FastAPI', 'Subtitles'] },
  rest: { note: 'How a page or an app talks to the backends I write.', flow: ['Request', 'API', 'JSON'] },
  oauth: {
    note: 'Google sign-in for volinor.com, behind a whitelist an admin approves.',
    flow: ['Google', 'Whitelist', 'Inside'],
  },
  docker: { note: 'Packs up the services on my home server.', flow: ['Image', 'Container', 'Running'] },
  kubernetes: { note: 'The GKE testbed for my final year project: copies of a service follow the load.', art: 'pods' },
  linux: {
    note: 'Ubuntu, the system under everything I host.',
    code: [
      [['$ ', 'dim'], ['docker ps']],
      [['$ ', 'dim'], ['systemctl status caddy']],
      [['active (running)', 'key']],
      [['$ ', 'dim'], ['_']],
    ],
  },
  caddy: { note: 'Stands in front of my apps and sends each request to the right one.', flow: ['Visitor', 'Caddy', 'App'] },
  cloudflare: {
    note: 'Puts a laptop in my flat on the internet without opening a port at home.',
    flow: ['Visitor', 'Tunnel', 'My laptop'],
  },
  git: { note: 'A push deploys this site, and runs the tests of my CS2 tool.', flow: ['Push', 'Checks', 'Live'] },
  rl: {
    note: 'The agent acts, sees what it earned and changes its policy in small clipped steps, so one bad batch cannot ruin it.',
    art: 'loop',
  },
  kepler: {
    note: 'Estimates how much energy each pod uses. On a cloud VM that is a model, not a meter, so I compare it with another.',
    art: 'signals',
  },
  adk: { note: 'What Vigil, my log triage agent, is built with.', art: 'logs' },
  whisper: { note: 'Turns speech into subtitles on my own server.', flow: ['Speech', 'Whisper', 'Subtitles'] },
  nextjs: {
    note: 'The framework this site is built on.',
    code: [
      [['export default function ', 'key'], ['Page() {']],
      [['  return ', 'key'], ['<Berktan />;']],
      [['}']],
    ],
  },
  flutter: { note: 'AimTrace, an app that reads movement from a sensor.', flow: ['Sensor', 'Bluetooth', 'Phone'] },
  esp32: { note: 'Notices me sitting down at my desk and wakes my PC.', art: 'radar' },
};
