import express from 'express';
import dotenv from 'dotenv';
import cors from "cors"
import { checkPgsqlConnection } from './config/pgsql.js';
import userRoutes from './routes/user.routes.js';
import repositoryRoutes from './routes/repository.routes.js';
import llmRoutes from './routes/llm.route.js';

const app = express();
dotenv.config();
void checkPgsqlConnection();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const port = process.env.PORT || 3000;


app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});

app.use("/api/users", userRoutes);
app.use("/api/repositories", repositoryRoutes);
app.use("/api/llm", llmRoutes);
app.get('/', (req, res) => {
  res.send('Hello, World!');
});