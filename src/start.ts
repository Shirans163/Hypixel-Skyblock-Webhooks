import { botStart } from './tg/tg.main.ts';
import './db/db.repository.ts';
import './api/api.main/main.webhooks.ts';
import './api/api.crons/crons.service.ts';

botStart()