import mongoose from 'mongoose';
import { Car } from '../models/car.js';
import type { ImageStore } from './imageStore.js';

export const MAX_PHOTOS = 8;
export const photoKey = (carId: string, photoId: string) => `cars/${carId}/${photoId}.webp`;

/**
 * Cars used to hold one photo at `cars/<id>.webp`. Move each into the per-car folder layout and list it in `photos`,
 * keeping its cache-busting version. Safe to run on every start: it only touches cars that still have the old shape.
 */
export async function migrateLegacyPhotos(store: ImageStore): Promise<number> {
  const legacy = await Car.find({ imageVersion: { $exists: true }, 'photos.0': { $exists: false } }).select('imageVersion');
  let moved = 0;
  for (const car of legacy) {
    const oldKey = `cars/${car.id}.webp`;
    const data = await store.get(oldKey);
    if (!data) {
      await Car.updateOne({ _id: car._id }, { $unset: { imageVersion: 1 } });
      continue;
    }
    const photoId = new mongoose.Types.ObjectId();
    await store.put(photoKey(car.id, String(photoId)), data);
    await Car.updateOne({ _id: car._id }, { $set: { photos: [{ _id: photoId, v: car.imageVersion }] } });
    await store.remove(oldKey);
    moved += 1;
  }
  return moved;
}
