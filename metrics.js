import { Histogram, collectDefaultMetrics } from 'prom-client';

collectDefaultMetrics();

export const dbOpHistogram = new Histogram({
  name: 'db_operation_duration_ms',
  help: 'Database operation duration in ms',
  labelNames: ['op'],
  buckets: [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000],
});


