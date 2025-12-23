import { Router } from "express";
import { auth } from "../middleware/auth.js";
import requireRole, { Roles } from "../middleware/requireRole.js";
import {
  createWorkshopRequest, listMyWorkshops, editWorkshopRequest, deleteAcceptedWorkshop, createRequestFromEvent, getWorkshopRequest,listWorkshopParticipants
} from "../controllers/professorWorkshopController.js";

const r = Router();

r.post("/workshops", auth, requireRole(Roles.PROFESSOR), createWorkshopRequest);
r.post('/workshops/from-event/:id', auth, requireRole(Roles.PROFESSOR), createRequestFromEvent);
r.get("/workshops", auth, requireRole(Roles.PROFESSOR), listMyWorkshops);
r.get('/workshops/:id', auth, requireRole(Roles.PROFESSOR), getWorkshopRequest);
r.put("/workshops/:id", auth, requireRole(Roles.PROFESSOR), editWorkshopRequest);
r.delete("/workshops/:id/accepted", auth, requireRole(Roles.PROFESSOR), deleteAcceptedWorkshop);

// NEW: list participants for a workshop (requirement 1)
r.get("/workshops/:workshopId/participants", auth, requireRole(Roles.PROFESSOR), listWorkshopParticipants);

export default r;
