package pl.damiankaplon.splitit.project.internal.expense

import jakarta.persistence.EntityNotFoundException
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import pl.damiankaplon.splitit.kernel.TagSuggestionTuning
import java.time.Instant
import java.util.UUID

@Repository
interface ExpenseRepository :
    JpaRepository<Expense, UUID>,
    JpaSpecificationExecutor<Expense> {
    /**
     * Sums per tag of the expenses dated in [from, to]; untagged ones are
     * summed under a null tag.
     */
    @Query(
        """
        select new pl.damiankaplon.splitit.project.internal.expense.TagTotal(e.tagName, t.color, sum(e.data.amount))
        from Expense e left join ExpenseTag t on t.id.projectId = e.projectId and t.id.name = e.tagName
        where e.projectId = :projectId and e.data.date >= :from and e.data.date <= :to
        group by e.tagName, t.color
        """,
    )
    fun sumAmountByTag(
        projectId: UUID,
        from: Instant,
        to: Instant,
    ): List<TagTotal>

    @Query(
        nativeQuery = true,
        value = """
        with most_similar_tagged as (
            select tag_name,
                   greatest(
                       word_similarity(title_without_case_accents_digits, query_without_case_accents_digits),
                       word_similarity(query_without_case_accents_digits, title_without_case_accents_digits)
                   ) as similarity
            from (
                select tag_name, date,
                       regexp_replace(unaccent(lower(title)), '[0-9]+', ' ', 'g') as title_without_case_accents_digits,
                       regexp_replace(unaccent(lower(:title)), '[0-9]+', ' ', 'g') as query_without_case_accents_digits
                from expense
                where project_id = :projectId and tag_name is not null
            ) tagged
            order by similarity desc, date desc
            limit :mostSimilarCount
        )
        select tag_name
        from most_similar_tagged
        where similarity >= :minSimilarity
        group by tag_name
        order by sum(similarity) desc, tag_name
        limit 1
        """,
    )
    fun findTagMostVotedByMostSimilarTitles(
        projectId: UUID,
        title: String,
        mostSimilarCount: Int,
        minSimilarity: Double,
    ): String?

    fun suggestTagName(
        projectId: UUID,
        title: String,
    ): String? {
        val trimmed = title.trim().takeIf { it.isNotEmpty() } ?: return null
        return findTagMostVotedByMostSimilarTitles(
            projectId,
            trimmed,
            TagSuggestionTuning.MOST_SIMILAR_TAGGED_EXPENSES_VOTING,
            TagSuggestionTuning.MIN_TITLE_SIMILARITY_TO_VOTE,
        )
    }

    fun findByProjectIdAndTagName(
        projectId: UUID,
        tagName: String,
    ): List<Expense>

    fun findByIdAndProjectId(
        id: UUID,
        projectId: UUID,
    ): Expense?

    fun findByIdAndProjectIdOrThrow(
        id: UUID,
        projectId: UUID,
    ): Expense =
        findByIdAndProjectId(id, projectId)
            ?: throw EntityNotFoundException("${Expense::class.qualifiedName} not found by id=$id, projectId=$projectId")
}
