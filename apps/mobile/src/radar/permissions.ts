export type RadarPermission = 'unknown' | 'granted' | 'denied';

export function nextPermission(current: RadarPermission, allow: boolean): RadarPermission {
  void current;
  return allow ? 'granted' : 'denied';
}

export function appWorksWithoutPermission(notify: RadarPermission, calendar: RadarPermission): boolean {
  void notify;
  void calendar;
  return true;
}
