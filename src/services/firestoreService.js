import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../config/firebase";

export function subscribeProducts(categoryId, onData, onError) {
  const productsRef = collection(db, "products");
  const targetQuery = categoryId
    ? query(productsRef, where("category", "==", categoryId))
    : productsRef;

  return onSnapshot(
    targetQuery,
    (snapshot) => {
      const items = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function getProductById(id) {
  const docRef = doc(db, "products", id);
  const snapshot = await getDoc(docRef);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() };
}

export async function createOrderWithStockCheck({ buyer, user, items, total }) {
  if (!user) throw new Error("Debés iniciar sesión para generar una orden.");
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("El carrito está vacío.");
  }

  return runTransaction(db, async (transaction) => {
    const verifiedItems = [];

    for (const item of items) {
      const productRef = doc(db, "products", item.id);
      const productSnap = await transaction.get(productRef);

      if (!productSnap.exists()) {
        throw new Error(`El producto "${item.name}" ya no existe en el catálogo.`);
      }

      const currentStock = Number(productSnap.data().stock ?? 0);
      if (currentStock < item.quantity) {
        throw new Error(
          `Stock insuficiente para "${item.name}". Disponible: ${currentStock}.`
        );
      }

      transaction.update(productRef, { stock: currentStock - item.quantity });
      verifiedItems.push({
        id: item.id,
        name: productSnap.data().name || item.name,
        price: Number(productSnap.data().price ?? item.price),
        quantity: item.quantity,
      });
    }

    const orderRef = doc(collection(db, "orders"));
    transaction.set(orderRef, {
      userId: user.uid,
      userEmail: user.email,
      buyer: {
        name: buyer.name.trim(),
        phone: buyer.phone.trim(),
        address: buyer.address.trim(),
        city: buyer.city.trim(),
      },
      items: verifiedItems,
      total,
      status: "generated",
      createdAt: serverTimestamp(),
    });

    return orderRef.id;
  });
}
