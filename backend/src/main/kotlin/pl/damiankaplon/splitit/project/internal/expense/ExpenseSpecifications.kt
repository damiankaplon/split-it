package pl.damiankaplon.splitit.project.internal.expense

import jakarta.persistence.criteria.Path
import jakarta.persistence.criteria.Root
import org.springframework.data.domain.Sort
import org.springframework.data.jpa.domain.Specification
import pl.damiankaplon.splitit.kernel.ExpenseData
import java.time.Instant
import java.util.UUID

enum class ExpenseOrder {
    DATE,
    CREATED_AT,
}

object ExpenseSpecifications {
    fun inProject(projectId: UUID) =
        Specification<Expense> { root, _, cb ->
            cb.equal(root.get<UUID>(Expense::projectId.name), projectId)
        }

    /**
     * Case-insensitive match on the tag name; expenses without a tag never
     * match.
     */
    fun hasTag(tag: String) =
        Specification<Expense> { root, _, cb ->
            cb.equal(cb.lower(root.get(Expense::tagName.name)), tag.lowercase())
        }

    fun createdBy(userId: String) =
        Specification<Expense> { root, _, cb ->
            cb.equal(root.get<String>(Expense::createdBy.name), userId)
        }

    /**
     * Case-insensitive "contains" match on the title; `%` and `_` in the input
     * are matched literally.
     */
    fun titleContains(text: String) =
        Specification { root, _, cb ->
            val escaped =
                text
                    .lowercase()
                    .replace("\\", "\\\\")
                    .replace("%", "\\%")
                    .replace("_", "\\_")
            cb.like(cb.lower(root.data().get(ExpenseData::title.name)), "%$escaped%", '\\')
        }

    fun dateFrom(from: Instant) =
        Specification { root, _, cb ->
            cb.greaterThanOrEqualTo(root.data().get(ExpenseData::date.name), from)
        }

    fun dateTo(to: Instant) =
        Specification { root, _, cb ->
            cb.lessThanOrEqualTo(root.data().get(ExpenseData::date.name), to)
        }

    fun newestFirst(order: ExpenseOrder): Sort {
        val time =
            when (order) {
                ExpenseOrder.DATE -> "data.date"
                ExpenseOrder.CREATED_AT -> Expense::createdAt.name
            }
        return Sort.by(Sort.Order.desc(time), Sort.Order.desc("id"))
    }

    /** Expenses that come before [expense] when listed [newestFirst] in the same [order]. */
    fun listedBefore(
        expense: Expense,
        order: ExpenseOrder,
    ) = Specification { root, _, cb ->
        val (time, expenseTime) =
            when (order) {
                ExpenseOrder.DATE -> root.data().get<Instant>(ExpenseData::date.name) to expense.data.date
                ExpenseOrder.CREATED_AT -> root.get<Instant>(Expense::createdAt.name) to expense.createdAt
            }
        val id = root.get<UUID>(Expense::id.name)
        cb.or(
            cb.greaterThan(time, expenseTime),
            cb.and(cb.equal(time, expenseTime), cb.greaterThan(id, expense.id)),
        )
    }

    private fun Root<Expense>.data(): Path<ExpenseData> = get(Expense::data.name)
}
