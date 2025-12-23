import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import requireRole, { Roles } from "../middleware/requireRole.js";
import { createWorkshopRequest, editWorkshopRequest, myWorkshopRequests } from "../controllers/workshopController.js";

const r = Router();
r.use(requireAuth, requireRole(Roles.PROFESSOR));

r.post("/", createWorkshopRequest);
r.patch("/:id", editWorkshopRequest);
r.get("/mine", myWorkshopRequests);

export default r;
