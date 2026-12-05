import { Router } from "express";
import { askQuestion } from "../controllers/ask.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

const llmRouter = Router();

llmRouter.post("/ask", requireAuth, askQuestion);

export default llmRouter; 