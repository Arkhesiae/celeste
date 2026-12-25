import cron from 'node-cron';
import { DEMAND_MAIL_CRON } from '../config/schedules.js';
import { sendDueDemandMails } from '../services/demand/index.js';

// Les mails « nouvelle demande » des vagues suivantes (règle « Envoi différé des demandes »)
cron.schedule(DEMAND_MAIL_CRON, () =>
  sendDueDemandMails().catch((error) => console.error('Erreur mails de demande différés:', error)),
);
