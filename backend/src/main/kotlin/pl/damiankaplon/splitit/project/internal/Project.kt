package pl.damiankaplon.splitit.project.internal

import jakarta.persistence.CollectionTable
import jakarta.persistence.Column
import jakarta.persistence.ElementCollection
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.Table
import pl.damiankaplon.splitit.project.internal.policy.SplitPolicyType
import java.util.Currency
import java.util.UUID

@Entity
@Table(name = "project")
class Project private constructor(
    ownerId: String,
    @Column(name = "name", nullable = false)
    val name: String,
    /** Currency of every expense in the project; stored as its ISO 4217 code. */
    @Column(name = "currency", nullable = false)
    val currency: Currency,
    /** How every expense in the project is divided among its members. */
    @Enumerated(EnumType.STRING)
    @Column(name = "split_policy", nullable = false)
    val splitPolicy: SplitPolicyType,
) {
    @Id
    val id: UUID = UUID.randomUUID()

    @Column(name = "owner_id", nullable = false)
    var ownerId: String = ownerId
        protected set

    constructor(
        name: String,
        owner: ProjectMember,
        currency: Currency,
        splitPolicy: SplitPolicyType = SplitPolicyType.EQUAL_SHARE,
    ) : this(
        owner.userId,
        name,
        currency,
        splitPolicy,
    ) {
        _members.add(owner)
    }

    @ElementCollection
    @CollectionTable(name = "project_member", joinColumns = [JoinColumn(name = "project_id")])
    private val _members: MutableSet<ProjectMember> = linkedSetOf()

    val members: Set<ProjectMember> get() = _members

    fun hasMember(userId: String): Boolean = _members.any { it.userId == userId }

    fun transferOwnershipTo(memberId: String) {
        require(hasMember(memberId)) { "$memberId is not a member of project=$id" }
        ownerId = memberId
    }

    /**
     * Adds the member unless a member with the same user id already belongs to
     * the project.
     */
    fun add(member: ProjectMember) {
        require(!_members.contains(member)) { "$member is already a member of $this" }
        _members += member
    }
}
