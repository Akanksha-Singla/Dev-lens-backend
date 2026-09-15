import { createUserRepository, deleteUserRepositoryById, getRepositories, getRepositoryById, indexRepository } from "../controllers/repository.controller";
import { Router } from "express";


const repositoryRouter = Router();

repositoryRouter.post("/createUserRepository", createUserRepository);
repositoryRouter.get("/getRepositories", getRepositories);
repositoryRouter.get("/getRepositoryById/:id", getRepositoryById);
repositoryRouter.delete("/deleteUserRepository/:id", deleteUserRepositoryById);
repositoryRouter.post("/indexRepository/:id", indexRepository);
export default repositoryRouter;