import type { Purchase } from './api'
import { formatDate, formatMoney } from '../../shared/format'
export function PurchasesTable({
  purchases,
  showProduct = false,
  onEdit,
  onDelete,
}: {
  purchases: Purchase[]
  showProduct?: boolean
  /** With these, each row gets Edit and Delete. */
  onEdit?: (purchase: Purchase) => void
  onDelete?: (purchase: Purchase) => void
}) {
  return (
    <table>
      <thead>
        <tr>
          <th>Date</th>
          {showProduct && <th>Product</th>}
          <th className="num">Quantity</th>
          <th className="num">On Hand</th>
          <th className="num">Unit Cost</th>
          <th className="num">Suggested Price</th>
          {onEdit && <th aria-label="Actions" />}
        </tr>
      </thead>
      <tbody>
        {purchases.map((p) => (
          <tr key={p.id}>
            <td>{formatDate(p.purchasedOn)}</td>
            {showProduct && <td>{p.product.name}</td>}
            <td className="num">{p.quantity}</td>
            <td className="num">{p.onHand}</td>
            <td className="num">{formatMoney(p.unitCost)}</td>
            <td className="num">{formatMoney(p.suggestedPrice)}</td>
            {onEdit && onDelete && (
              <td className="actions">
                <button className="link" onClick={() => onEdit(p)}>
                  Edit
                </button>
                {/* Stock has left a Purchase whose On Hand is below its quantity: it can't be deleted. */}
                {p.onHand === p.quantity && (
                  <button className="link danger" onClick={() => onDelete(p)}>
                    Delete
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
