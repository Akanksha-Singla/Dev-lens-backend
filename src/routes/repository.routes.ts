import {
    connectRepository,
    createUserRepository,
    deleteUserRepositoryById,
    getIndexingStatus,
    getRepositories,
    getRepositoryById,
    indexRepository,
} from "../controllers/repository.controller.js";
import {
    getImpact,
    getOnboarding,
    getRefs,
    getSyncStatus,
    indexRef,
    patchSyncSettings,
    regenerateOnboarding,
    triggerSyncNow,
} from "../controllers/tier2.repository.controller.js";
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

repositoryRouter.patch("/:id/sync", patchSyncSettings);
repositoryRouter.get("/:id/sync-status", getSyncStatus);
repositoryRouter.post("/:id/sync-now", triggerSyncNow);
repositoryRouter.post("/:id/index-ref", indexRef);
repositoryRouter.get("/:id/refs", getRefs);
repositoryRouter.get("/:id/onboarding", getOnboarding);
repositoryRouter.post("/:id/onboarding/regenerate", regenerateOnboarding);
repositoryRouter.get("/:id/impact", getImpact);

export default repositoryRouter;