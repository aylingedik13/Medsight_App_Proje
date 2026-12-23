export const HEALTH_QUEUE = 'medsight-health';

export type WorkerJob = {
  name: string;
  paid: boolean;
};

export function canRunJob(job: WorkerJob, paidFeaturesEnabled: boolean): boolean {
  if (job.paid && !paidFeaturesEnabled) {
    return false;
  }
  return true;
}
