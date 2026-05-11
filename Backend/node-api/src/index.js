import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
dotenv.config();

import connectMongoDB from './config/mongodb.js';
import runMigrations from './migrations/runMigrations.js';
import authRoutes from './routes/authRoutes.js'
import electionRoutes from './routes/electionRoutes.js';
import candidateRoutes from './routes/candidateRoutes.js';
import voteRoutes from './routes/voteRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();

app.use(cors());
app.use(helmet());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'Node API running', version: '1.0.0' });
});

app.use('/api/auth' ,                       authRoutes);
app.use('/api/elections',                   electionRoutes);
app.use('/api/elections/:id/candidates',    candidateRoutes);
app.use('/api/votes',                       voteRoutes);
app.use('/api/admin',                       adminRoutes);

const PORT = process.env.PORT || 3001;

const start = async () => {
  await connectMongoDB();
  await runMigrations();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

start();