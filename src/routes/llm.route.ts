import { Router } from "express";
import { askQuestion } from "../controllers/ask.controller";

const llmRouter = Router();

llmRouter.post("/ask", askQuestion);

export default llmRouter; 