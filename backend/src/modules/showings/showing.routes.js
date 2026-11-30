import { Router } from 'express';
import { getShowingById, getShowings, postShowing, removeShowing } from './showing.controller.js';

export const showingRoutes = Router();
showingRoutes.get('/', getShowings);
showingRoutes.post('/', postShowing);
showingRoutes.get('/:id', getShowingById);
showingRoutes.delete('/:id', removeShowing);
