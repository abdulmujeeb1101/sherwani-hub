'use server'
// Cart buttons. Adding a design is the studio's job (addDesignToCart, Task 17).
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { currentCartRef } from '@/lib/cart-session'
import { removeItem } from '@/lib/data/cart'

const ItemId = z.string().min(1).max(40)

/** Removes one item from the visitor's own cart (bound to the item id in the form). */
export async function removeCartItem(itemId: string): Promise<void> {
  const id = ItemId.safeParse(itemId)
  if (!id.success) return
  await removeItem(await currentCartRef(), id.data)
  revalidatePath('/cart')
}
