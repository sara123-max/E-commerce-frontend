import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Banknote, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api-client'
import { formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import { storefrontCatalogueApi, storefrontKeys } from '../api/catalogue-api'
import { cartKey, useServerCart } from '../cart/use-cart'
import { ProductImage } from '../components/ProductImage'
import { AddressForm } from '../customer/AddressForm'
import { formatAddress, useMyAddresses } from '../customer/addresses-api'
import { useCustomerSession } from '../customer/customer-session'
import { shopContainer } from '../layout/shop-context'
import { ordersApi, ordersKeys } from '../orders/orders-api'
import { deliveryFeeFor, deliversTo } from './delivery-rules'

const NOTE_MAX = 500

/** A new random key per checkout page: a double click or a retry gives ONE order. */
function newCheckoutKey(): string {
  return crypto.randomUUID()
}

/**
 * Checkout (US-043..045, D8): delivery address, delivery method, optional message, cash on delivery.
 * Only the methods that deliver to the address's governorate are offered; delivery is free from a method's threshold.
 * Prices, stock and the delivery fee are computed again by the server when the order is placed.
 */
export function CheckoutPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const session = useCustomerSession()
  const cart = useServerCart()
  const addresses = useMyAddresses()
  const deliveryMethods = useQuery({
    queryKey: storefrontKeys.deliveryMethods(),
    queryFn: storefrontCatalogueApi.deliveryMethods,
  })

  const [idempotencyKey] = useState(newCheckoutKey)
  const [chosenAddressId, setAddressId] = useState<number | null>(null)
  const [chosenMethodId, setMethodId] = useState<number | null>(null)
  const [addingAddress, setAddingAddress] = useState(false)
  const [note, setNote] = useState('')
  const [orderError, setOrderError] = useState<string | null>(null)

  // Defaults: the default address and the first delivery method, until the customer chooses.
  const addressId =
    chosenAddressId ??
    addresses.data?.find((a) => a.isDefault)?.id ??
    addresses.data?.[0]?.id ??
    null
  const address = addresses.data?.find((a) => a.id === addressId) ?? null
  // Only the methods that deliver to the address's governorate (the server checks it again).
  const availableMethods = address
    ? (deliveryMethods.data ?? []).filter((m) =>
        deliversTo(m, address.governorate)
      )
    : []
  const method =
    availableMethods.find((m) => m.id === chosenMethodId) ??
    availableMethods[0] ??
    null
  const methodId = method?.id ?? null

  const place = useMutation({
    mutationFn: () =>
      ordersApi.place({
        idempotencyKey,
        addressId: addressId!,
        deliveryMethodId: methodId!,
        note: note.trim() || null,
      }),
    onSuccess: async (order) => {
      // The cart was emptied by the server; the stock shown on product pages changed (D22).
      queryClient.removeQueries({ queryKey: cartKey() })
      await queryClient.invalidateQueries({ queryKey: ordersKeys.all() })
      void queryClient.invalidateQueries({ queryKey: storefrontKeys.all() })
      navigate(`/order-confirmed/${order.number}`, { replace: true })
    },
    onError: (error) => {
      setOrderError(error.message)
      if (error instanceof ApiError && error.status === 400) {
        // Stock, products or delivery methods changed: reload the cart and the choices as they are now.
        void queryClient.invalidateQueries({ queryKey: storefrontKeys.all() })
      }
      toast.error(error.message)
    },
  })

  if (cart.isPending || addresses.isPending || deliveryMethods.isPending) {
    return (
      <p
        role="status"
        className={cn(
          shopContainer,
          'flex items-center gap-2 py-24 text-black/60'
        )}
      >
        <Loader2 className="size-5 animate-spin" aria-hidden />
        Chargement…
      </p>
    )
  }

  if (!cart.data || !addresses.data || !deliveryMethods.data) {
    const loadError = cart.error ?? addresses.error ?? deliveryMethods.error
    return (
      <p role="alert" className={cn(shopContainer, 'py-24 text-black/60')}>
        {loadError?.message ?? 'La page n’a pas pu être chargée.'}
      </p>
    )
  }

  if (cart.data.lines.length === 0) {
    return (
      <div className={cn(shopContainer, 'py-24 text-center')}>
        <h1 className="text-2xl font-black uppercase">Votre panier est vide</h1>
        <Link to="/products" className="mt-6 inline-block underline">
          Retour à la boutique
        </Link>
      </div>
    )
  }

  const customer =
    session.status === 'authenticated' ? session.session.customer : null
  const deliveryFee = method ? deliveryFeeFor(method, cart.data.subtotal) : 0
  const total = cart.data.subtotal + deliveryFee
  const canOrder =
    cart.data.canCheckout &&
    addressId !== null &&
    methodId !== null &&
    !addingAddress &&
    !place.isPending

  return (
    <div className={cn(shopContainer, 'py-8')}>
      <h1 className="mb-6 text-3xl font-black uppercase md:text-4xl">
        Commande
      </h1>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          {/* 1. Address */}
          <section
            className="rounded-2xl border border-black/10 p-5 md:p-6"
            aria-labelledby="step-address"
          >
            <h2 id="step-address" className="mb-4 text-xl font-bold">
              1. Adresse de livraison
            </h2>
            {addresses.data.length > 0 && !addingAddress ? (
              <fieldset>
                <legend className="sr-only">Choisissez une adresse</legend>
                <div className="space-y-3">
                  {addresses.data.map((a) => (
                    <label
                      key={a.id}
                      className={cn(
                        'flex cursor-pointer gap-3 rounded-xl border p-4',
                        addressId === a.id ? 'border-black' : 'border-black/10'
                      )}
                    >
                      <input
                        type="radio"
                        name="address"
                        className="mt-1 size-4 accent-black"
                        checked={addressId === a.id}
                        onChange={() => setAddressId(a.id)}
                      />
                      <span className="text-sm">
                        <span className="font-bold">
                          {a.fullName}
                          {a.label ? (
                            <span className="font-normal text-black/60">
                              {' '}
                              · {a.label}
                            </span>
                          ) : null}
                        </span>
                        <span className="block text-black/60">
                          {formatAddress(a)}
                        </span>
                        <span className="block text-black/60">{a.phone}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            {addingAddress || addresses.data.length === 0 ? (
              <AddressForm
                defaultFullName={customer?.fullName}
                defaultPhone={customer?.phone ?? ''}
                onSaved={(saved) => {
                  setAddressId(saved.id)
                  setAddingAddress(false)
                }}
                onCancel={
                  addresses.data.length > 0
                    ? () => setAddingAddress(false)
                    : undefined
                }
              />
            ) : (
              <Button
                type="button"
                variant="outline"
                className="mt-4 rounded-full"
                onClick={() => setAddingAddress(true)}
              >
                <Plus aria-hidden />
                Nouvelle adresse
              </Button>
            )}
          </section>

          {/* 2. Delivery */}
          <section
            className="rounded-2xl border border-black/10 p-5 md:p-6"
            aria-labelledby="step-delivery"
          >
            <h2 id="step-delivery" className="mb-4 text-xl font-bold">
              2. Mode de livraison
            </h2>
            {deliveryMethods.data.length === 0 ? (
              <p role="alert" className="text-black/60">
                Cette boutique ne propose pas encore de livraison. Contactez-la
                pour commander.
              </p>
            ) : !address || addingAddress ? (
              <p className="text-black/60">
                Choisissez une adresse pour voir les modes de livraison.
              </p>
            ) : availableMethods.length === 0 ? (
              <p
                role="alert"
                className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
              >
                Aucun mode de livraison ne dessert le gouvernorat de{' '}
                {address.governorate}. Choisissez une autre adresse ou contactez
                la boutique.
              </p>
            ) : (
              <fieldset>
                <legend className="sr-only">
                  Choisissez un mode de livraison
                </legend>
                <div className="space-y-3">
                  {availableMethods.map((m) => {
                    const fee = deliveryFeeFor(m, cart.data.subtotal)
                    return (
                      <label
                        key={m.id}
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-xl border p-4',
                          methodId === m.id ? 'border-black' : 'border-black/10'
                        )}
                      >
                        <input
                          type="radio"
                          name="delivery"
                          className="mt-1 size-4 accent-black"
                          checked={methodId === m.id}
                          onChange={() => setMethodId(m.id)}
                        />
                        <span className="flex-1 text-sm">
                          <span className="font-bold">{m.name}</span>
                          {m.estimatedDelay ? (
                            <span className="text-black/60">
                              {' '}
                              · {m.estimatedDelay}
                            </span>
                          ) : null}
                          {m.description ? (
                            <span className="block text-black/60">
                              {m.description}
                            </span>
                          ) : null}
                          {fee > 0 && m.freeShippingThreshold !== null ? (
                            <span className="block text-black/60">
                              Gratuite dès{' '}
                              {formatPrice(m.freeShippingThreshold)} d’achats
                            </span>
                          ) : null}
                        </span>
                        <span className="text-right text-sm font-bold">
                          {fee === 0 ? 'Gratuite' : formatPrice(fee)}
                          {fee === 0 && m.fee > 0 ? (
                            <span className="block text-xs font-normal text-black/40 line-through">
                              {formatPrice(m.fee)}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            )}
          </section>

          {/* 3. Payment */}
          <section
            className="rounded-2xl border border-black/10 p-5 md:p-6"
            aria-labelledby="step-payment"
          >
            <h2 id="step-payment" className="mb-4 text-xl font-bold">
              3. Paiement
            </h2>
            <p className="flex items-center gap-3 rounded-xl border border-black p-4 text-sm">
              <Banknote className="size-5 shrink-0" aria-hidden />
              <span>
                <span className="font-bold">Paiement à la livraison</span>
                <span className="block text-black/60">
                  Vous payez en espèces à la réception de votre commande.
                </span>
              </span>
            </p>
            <label className="mt-5 block text-sm">
              <span className="font-medium">
                Message pour la boutique (facultatif)
              </span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
                rows={3}
                maxLength={NOTE_MAX}
                placeholder="Ex. : sonnez deux fois, livrez après 17 h…"
                className="mt-2 w-full rounded-lg border border-black/10 p-3"
              />
              <span className="mt-1 block text-right text-xs text-black/40">
                {note.length}/{NOTE_MAX}
              </span>
            </label>
          </section>
        </div>

        <section
          className="rounded-2xl border border-black/10 p-5 md:p-6 lg:sticky lg:top-28"
          aria-labelledby="order-summary"
        >
          <h2 id="order-summary" className="text-xl font-bold">
            Votre commande
          </h2>
          <ul className="mt-4 space-y-3">
            {cart.data.lines.map((l) => (
              <li key={l.id} className="flex items-center gap-3 text-sm">
                <ProductImage
                  url={l.imageUrl}
                  alt=""
                  className="size-14 shrink-0 rounded-lg"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.name}</span>
                  <span className="text-black/60">
                    {l.variantLabel ? `${l.variantLabel} · ` : ''}× {l.quantity}
                  </span>
                  {l.problem ? (
                    <span className="block text-[#FF3333]">{l.problem}</span>
                  ) : null}
                </span>
                <span className="font-medium">{formatPrice(l.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-3 border-t border-black/10 pt-4 text-black/60">
            <div className="flex justify-between">
              <dt>Sous-total</dt>
              <dd className="text-black">{formatPrice(cart.data.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Livraison{method ? ` (${method.name})` : ''}</dt>
              <dd className="text-black">
                {method
                  ? deliveryFee === 0
                    ? 'Gratuite'
                    : formatPrice(deliveryFee)
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between border-t border-black/10 pt-3 text-black">
              <dt className="font-bold">Total</dt>
              <dd className="text-xl font-bold">{formatPrice(total)}</dd>
            </div>
          </dl>

          {!cart.data.canCheckout ? (
            <p
              role="alert"
              className="mt-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Certains articles ne sont plus disponibles.{' '}
                <Link to="/cart" className="font-medium underline">
                  Modifier mon panier
                </Link>
              </span>
            </p>
          ) : orderError ? (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-[#FF3333]/10 p-3 text-sm text-[#B42318]"
            >
              {orderError}
            </p>
          ) : null}

          <Button
            type="button"
            onClick={() => {
              setOrderError(null)
              place.mutate()
            }}
            disabled={!canOrder}
            className="mt-6 h-12 w-full rounded-full bg-black text-base text-white hover:bg-black/80"
          >
            {place.isPending ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : null}
            {place.isPending
              ? 'Envoi de la commande…'
              : `Confirmer la commande · ${formatPrice(total)}`}
          </Button>
          <p className="mt-3 text-center text-xs text-black/60">
            En confirmant, vous vous engagez à payer {formatPrice(total)} à la
            livraison.
          </p>
        </section>
      </div>
    </div>
  )
}
