import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoutes } from '@/test/render'
import {
  callsTo,
  fakeApi,
  jsonResponse,
  problemResponse,
} from '@/test/fake-api'
import { setCurrentShop } from '../shop'
import { storefrontRoutes } from '../router'
import { localCart } from '../cart/local-cart'
import { viewOfLocalLine } from '../cart/use-cart-view'
import type { Cart } from '../cart/cart-api'
import type { PublicProduct } from '../api/types'
import { resetCustomerSessionForTests } from '../customer/customer-session'
import type { CustomerAddress } from '../customer/addresses-api'
import type { CustomerOrder } from '../orders/orders-api'

const shop = {
  name: 'Fashion Store',
  subdomain: 'fashion',
  description: null,
  logoUrl: null,
  phone: null,
  email: null,
  address: null,
  currency: 'TND',
}

const signedIn = {
  status: 'authenticated' as const,
  session: {
    accessToken: 'customer-token',
    accessTokenExpiresAt: '2030-01-01T00:00:00Z',
    customer: { fullName: 'Sami Trabelsi', email: 'sami@mail.tn', phone: null },
  },
}

function product(overrides: Partial<PublicProduct> = {}): PublicProduct {
  return {
    id: 1,
    name: 'Chemise',
    shortDescription: null,
    description: null,
    price: 50,
    promoPrice: null,
    categoryId: null,
    categoryName: null,
    images: [],
    variants: [],
    available: 3,
    ...overrides,
  }
}

const cart: Cart = {
  lines: [
    {
      id: 10,
      productId: 1,
      variantId: null,
      name: 'Chemise',
      variantLabel: null,
      imageUrl: null,
      unitPrice: 50,
      quantity: 2,
      available: 3,
      lineTotal: 100,
      problem: null,
    },
  ],
  itemCount: 2,
  subtotal: 100,
  canCheckout: true,
}

const home: CustomerAddress = {
  id: 7,
  label: 'Maison',
  fullName: 'Sami Trabelsi',
  phone: '+21698123456',
  street: '12 rue de Marseille',
  city: 'Tunis',
  governorate: 'Tunis',
  postalCode: '1001',
  isDefault: true,
}

const deliveryMethods = [
  {
    id: 3,
    name: 'Standard',
    description: null,
    type: 'HomeDelivery',
    fee: 7,
    freeShippingThreshold: null,
    governorates: ['Tunis', 'Ariana'],
    estimatedDelay: '2 à 4 jours',
  },
  {
    id: 4,
    name: 'Express',
    description: null,
    type: 'Express',
    fee: 12,
    freeShippingThreshold: null,
    governorates: ['Tunis'],
    estimatedDelay: '1 jour',
  },
]

const placedOrder: CustomerOrder = {
  number: 1001,
  reference: '#1001',
  placedAt: '2026-12-18T10:00:00Z',
  status: 'Pending',
  paymentMethod: 'CashOnDelivery',
  paymentStatus: 'Pending',
  items: [],
  subtotal: 100,
  discount: 0,
  deliveryFee: 7,
  total: 107,
  deliveryMethodName: 'Standard',
  deliveryEstimatedDelay: '2 à 4 jours',
  shippingAddress: { ...home },
  note: null,
  history: [{ status: 'Pending', changedAt: '2026-12-18T10:00:00Z' }],
}

beforeEach(() => {
  window.localStorage.clear()
  setCurrentShop('fashion')
  resetCustomerSessionForTests({ status: 'anonymous' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  setCurrentShop(null)
})

describe('viewOfLocalLine', () => {
  it('uses the server price and flags what cannot be ordered', () => {
    const p = product({
      promoPrice: 40,
      variants: [
        {
          id: 11,
          label: 'M',
          size: 'M',
          color: null,
          material: null,
          price: 45,
          available: 1,
        },
      ],
      available: 1,
    })

    expect(
      viewOfLocalLine({ productId: 1, variantId: 11, quantity: 1 }, p)
    ).toMatchObject({
      unitPrice: 45,
      variantLabel: 'M',
      problem: null,
    })
    expect(
      viewOfLocalLine({ productId: 1, variantId: 11, quantity: 2 }, p).problem
    ).toBe('Il ne reste que 1 unité(s) en stock.')
    expect(
      viewOfLocalLine({ productId: 1, variantId: null, quantity: 1 }, p).problem
    ).toBe('Choisissez une option pour ce produit.')
    expect(
      viewOfLocalLine({ productId: 1, variantId: 99, quantity: 1 }, p).problem
    ).toBe('Cette option n’est plus disponible.')
    expect(
      viewOfLocalLine({ productId: 1, variantId: null, quantity: 1 }, null)
        .problem
    ).toBe('Ce produit n’est plus disponible.')
  })
})

describe('cart page', () => {
  it('shows the browser cart with server prices and asks a visitor to log in to order', async () => {
    const user = userEvent.setup()
    localCart.add(1, null, 2)
    localCart.add(2, null, 5)
    fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/products/1': () =>
        jsonResponse(product({ promoPrice: 40 })),
      'GET /storefront/products/2': () =>
        jsonResponse(
          product({ id: 2, name: 'Robe', price: 120, available: 2 })
        ),
    })

    renderRoutes(storefrontRoutes, '/cart')

    const lines = await screen.findByRole('list', {
      name: 'Articles du panier',
    })
    expect(
      within(lines).getByText('Il ne reste que 2 unité(s) en stock.')
    ).toBeInTheDocument()
    // The summary button and the phone's bottom bar both stay off while a line has a problem.
    const orderButtons = screen.getAllByRole('button', { name: 'Commander' })
    expect(orderButtons).toHaveLength(2)
    orderButtons.forEach((button) => expect(button).toBeDisabled())

    await user.click(
      screen.getByRole('button', { name: 'Retirer Robe du panier' })
    )

    expect(localCart.lines()).toEqual([
      { productId: 1, variantId: null, quantity: 2 },
    ])
    const summary = screen.getByRole('region', { name: 'Récapitulatif' })
    expect(within(summary).getAllByText('80,000 DT')).toHaveLength(2) // 2 × 40 (promotion)

    await user.click(screen.getAllByRole('button', { name: 'Commander' })[0])
    expect(
      await screen.findByRole('heading', { name: 'Connexion' })
    ).toBeInTheDocument()
  })

  it('changes and removes lines of the signed-in customer’s cart on the server', async () => {
    const user = userEvent.setup()
    resetCustomerSessionForTests(signedIn)
    const fetchMock = fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/cart': () => jsonResponse(cart),
      'PUT /storefront/cart/items/10': () =>
        jsonResponse({
          ...cart,
          lines: [{ ...cart.lines[0], quantity: 3, lineTotal: 150 }],
          itemCount: 3,
          subtotal: 150,
        }),
      'DELETE /storefront/cart/items/10': () =>
        jsonResponse({
          lines: [],
          itemCount: 0,
          subtotal: 0,
          canCheckout: false,
        }),
    })

    renderRoutes(storefrontRoutes, '/cart')

    await user.click(
      await screen.findByRole('button', { name: 'Augmenter la quantité' })
    )
    await waitFor(() =>
      expect(callsTo(fetchMock, 'PUT /storefront/cart/items/10')).toHaveLength(
        1
      )
    )
    expect(
      JSON.parse(
        String(callsTo(fetchMock, 'PUT /storefront/cart/items/10')[0][1]?.body)
      )
    ).toEqual({ quantity: 3 })
    expect(await screen.findAllByText('150,000 DT')).not.toHaveLength(0)

    await user.click(
      screen.getByRole('button', { name: 'Retirer Chemise du panier' })
    )
    expect(
      await screen.findByText('Votre panier est vide.')
    ).toBeInTheDocument()
  })
})

describe('checkout', () => {
  it('places a cash-on-delivery order once and shows its number', async () => {
    const user = userEvent.setup()
    resetCustomerSessionForTests(signedIn)
    const fetchMock = fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/cart': () => jsonResponse(cart),
      'GET /storefront/account/addresses': () => jsonResponse([home]),
      'GET /storefront/delivery-methods': () => jsonResponse(deliveryMethods),
      'POST /storefront/checkout': () =>
        jsonResponse({
          number: 1001,
          reference: '#1001',
          status: 'Pending',
          paymentMethod: 'CashOnDelivery',
          total: 112,
          placedAt: '2026-12-18T10:00:00Z',
        }),
      'GET /storefront/account/orders/1001': () =>
        jsonResponse({ ...placedOrder, total: 112 }),
    })

    renderRoutes(storefrontRoutes, '/checkout')

    // Defaults: the default address and the first delivery method.
    expect(
      await screen.findByRole('radio', { name: /Sami Trabelsi/ })
    ).toBeChecked()
    expect(screen.getByRole('radio', { name: /Standard/ })).toBeChecked()
    expect(screen.getByText('Paiement à la livraison')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Express/ }))
    await user.type(
      screen.getByLabelText(/Message pour la boutique/),
      'Sonnez deux fois'
    )
    await user.click(
      screen.getByRole('button', { name: /Confirmer la commande · 112,000 DT/ })
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Merci pour votre commande !',
      })
    ).toBeInTheDocument()
    expect(screen.getByText('#1001')).toBeInTheDocument()

    const [, init] = callsTo(fetchMock, 'POST /storefront/checkout')[0]
    const body = JSON.parse(String(init?.body))
    expect(body).toMatchObject({
      addressId: 7,
      deliveryMethodId: 4,
      note: 'Sonnez deux fois',
    })
    expect(body.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/)
    // Prices are never sent: the server computes them.
    expect(body).not.toHaveProperty('total')
  })

  it('keeps the same checkout key when the customer tries again after an error', async () => {
    const user = userEvent.setup()
    resetCustomerSessionForTests(signedIn)
    const fetchMock = fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/cart': () => jsonResponse(cart),
      'GET /storefront/account/addresses': () => jsonResponse([home]),
      'GET /storefront/delivery-methods': () => jsonResponse(deliveryMethods),
      'POST /storefront/checkout': () =>
        problemResponse(400, {
          detail: 'Votre panier a changé : vérifiez votre panier.',
        }),
    })

    renderRoutes(storefrontRoutes, '/checkout')

    const confirm = await screen.findByRole('button', {
      name: /Confirmer la commande/,
    })
    await user.click(confirm)
    expect(
      await screen.findAllByText(
        'Votre panier a changé : vérifiez votre panier.'
      )
    ).not.toHaveLength(0)
    await user.click(
      screen.getByRole('button', { name: /Confirmer la commande/ })
    )

    await waitFor(() =>
      expect(callsTo(fetchMock, 'POST /storefront/checkout')).toHaveLength(2)
    )
    const keys = callsTo(fetchMock, 'POST /storefront/checkout').map(
      ([, init]) => JSON.parse(String(init?.body)).idempotencyKey
    )
    expect(keys[0]).toBe(keys[1])
  })

  it('offers only the methods that deliver to the chosen address', async () => {
    const user = userEvent.setup()
    resetCustomerSessionForTests(signedIn)
    const sousse: CustomerAddress = {
      ...home,
      id: 8,
      label: 'Famille',
      city: 'Sousse',
      governorate: 'Sousse',
      isDefault: false,
    }
    fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/cart': () => jsonResponse(cart),
      'GET /storefront/account/addresses': () => jsonResponse([home, sousse]),
      'GET /storefront/delivery-methods': () =>
        jsonResponse([
          ...deliveryMethods,
          {
            ...deliveryMethods[0],
            id: 5,
            name: 'Sahel',
            governorates: ['Sousse', 'Monastir'],
          },
        ]),
    })

    renderRoutes(storefrontRoutes, '/checkout')

    // Tunis: Standard and Express, not Sahel.
    expect(await screen.findByRole('radio', { name: /Standard/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Express/ })).toBeInTheDocument()
    expect(
      screen.queryByRole('radio', { name: /Sahel/ })
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Famille/ }))

    // Sousse: only Sahel, chosen automatically.
    expect(screen.getByRole('radio', { name: /Sahel/ })).toBeChecked()
    expect(
      screen.queryByRole('radio', { name: /Standard/ })
    ).not.toBeInTheDocument()
  })

  it('tells the customer when no method delivers to the address', async () => {
    resetCustomerSessionForTests(signedIn)
    fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/cart': () => jsonResponse(cart),
      'GET /storefront/account/addresses': () =>
        jsonResponse([{ ...home, governorate: 'Tozeur', city: 'Tozeur' }]),
      'GET /storefront/delivery-methods': () => jsonResponse(deliveryMethods),
    })

    renderRoutes(storefrontRoutes, '/checkout')

    expect(
      await screen.findByText(
        /Aucun mode de livraison ne dessert le gouvernorat de Tozeur/
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Confirmer la commande/ })
    ).toBeDisabled()
  })

  it('shows free delivery from the method’s threshold', async () => {
    resetCustomerSessionForTests(signedIn)
    fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/cart': () => jsonResponse(cart),
      'GET /storefront/account/addresses': () => jsonResponse([home]),
      'GET /storefront/delivery-methods': () =>
        jsonResponse([
          { ...deliveryMethods[0], freeShippingThreshold: cart.subtotal },
          { ...deliveryMethods[1], freeShippingThreshold: cart.subtotal + 1 },
        ]),
    })

    renderRoutes(storefrontRoutes, '/checkout')

    const standard = await screen.findByRole('radio', { name: /Standard/ })
    expect(standard.closest('label')).toHaveTextContent('Gratuite')
    const express = screen.getByRole('radio', { name: /Express/ })
    expect(express.closest('label')).toHaveTextContent('12,000 DT')
    expect(express.closest('label')).toHaveTextContent('Gratuite dès')
    expect(
      screen.getByRole('button', {
        name: new RegExp(`Confirmer la commande · ${cart.subtotal}`),
      })
    ).toBeInTheDocument()
  })

  it('asks for a first address before ordering', async () => {
    const user = userEvent.setup()
    resetCustomerSessionForTests(signedIn)
    let addresses: CustomerAddress[] = []
    const fetchMock = fakeApi({
      'GET /storefront': () => jsonResponse(shop),
      'GET /storefront/cart': () => jsonResponse(cart),
      'GET /storefront/account/addresses': () => jsonResponse(addresses),
      'GET /storefront/delivery-methods': () => jsonResponse(deliveryMethods),
      'GET /storefront/governorates': () => jsonResponse(['Ariana', 'Tunis']),
      'POST /storefront/account/addresses': () => {
        addresses = [home]
        return jsonResponse(home, 201)
      },
    })

    renderRoutes(storefrontRoutes, '/checkout')

    expect(
      await screen.findByRole('button', { name: /Confirmer la commande/ })
    ).toBeDisabled()
    expect(screen.getByLabelText('Nom du destinataire')).toHaveValue(
      'Sami Trabelsi'
    )
    await user.type(screen.getByLabelText('Téléphone'), '98123456')
    await user.type(screen.getByLabelText('Adresse'), '12 rue de Marseille')
    await user.type(screen.getByLabelText('Ville'), 'Tunis')
    await user.selectOptions(
      await screen.findByLabelText('Gouvernorat'),
      'Tunis'
    )
    await user.click(
      screen.getByRole('button', { name: 'Enregistrer l’adresse' })
    )

    expect(
      await screen.findByRole('radio', { name: /Sami Trabelsi/ })
    ).toBeChecked()
    expect(
      screen.getByRole('button', { name: /Confirmer la commande/ })
    ).toBeEnabled()
    expect(
      JSON.parse(
        String(
          callsTo(fetchMock, 'POST /storefront/account/addresses')[0][1]?.body
        )
      )
    ).toMatchObject({
      phone: '98123456',
      governorate: 'Tunis',
      postalCode: null,
      label: null,
    })
  })
})
