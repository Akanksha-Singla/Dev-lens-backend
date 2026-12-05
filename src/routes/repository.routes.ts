import {
    connectRepository,
    createUserRepository,
    deleteUserRepositoryById,
    getIndexingStatus,
    getRepositories,
    getRepositoryById,
    indexRepository,
} from "../controllers/repository.controller.js";
import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";


const repositoryRouter = Router();

repositoryRouter.use(requireAuth);

repositoryRouter.post("/connect", connectRepository);
repositoryRouter.post("/createUserRepository", createUserRepository);
repositoryRouter.get("/getRepositories", getRepositories);
repositoryRouter.get("/getRepositoryById/:id", getRepositoryById);
repositoryRouter.delete("/deleteUserRepository/:id", deleteUserRepositoryById);
repositoryRouter.post("/indexRepository/:id", indexRepository);
repositoryRouter.get("/indexRepository/:id/status", getIndexingStatus);
export default repositoryRouter;