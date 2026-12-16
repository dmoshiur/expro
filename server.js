import app from './server/app.js';
import env from './server/config/env.js';

app.listen(env.port, '0.0.0.0', () => {
  console.log(`Expro Group static website listening on port ${env.port}`);
  console.log(`Public site maintenance mode: ${env.maintenanceMode ? 'ON' : 'OFF'}`);
});
