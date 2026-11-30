import { createShowing, deleteShowing, getShowing, listUpcomingShowings } from './showing.service.js';

export async function postShowing(request, response, next) {
  try {
    const data = await createShowing(request.body);
    response.status(201).json({ success: true, data });
  } catch (error) { next(error); }
}

export async function getShowings(_request, response, next) {
  try {
    response.json({ success: true, data: await listUpcomingShowings() });
  } catch (error) { next(error); }
}

export async function getShowingById(request, response, next) {
  try {
    response.json({ success: true, data: await getShowing(request.params.id) });
  } catch (error) { next(error); }
}

export async function removeShowing(request, response, next) {
  try {
    const data = await deleteShowing(request.params.id);
    response.json({ success: true, data });
  } catch (error) { next(error); }
}
