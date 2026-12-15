# ERD

```mermaid
erDiagram
    organizations ||--o{ users : "memiliki akun"
    organizations ||--o{ letter_submissions : "mengajukan"
    letter_categories ||--o{ letter_submissions : "jenis"
    users ||--o{ letter_submissions : "submittedBy"
    users ||--o{ letter_submissions : "decidedBy"
    letter_submissions ||--o{ letter_documents : "versi dokumen"
    letter_submissions ||--o{ letter_reviews : "riwayat pemeriksaan"
    users ||--o{ letter_documents : "uploadedBy"
    users ||--o{ letter_reviews : "reviewer"
    users ||--o{ notifications : "menerima"
    users ||--o{ activity_logs : "melakukan"

    organizations { int id PK  string name UK  string shortName  string periode  bool isActive }
    users { int id PK  string email UK  string password  enum role  int organizationId FK  bool isActive }
    letter_categories { int id PK  string name UK }
    letter_submissions { int id PK  int organizationId FK  int categoryId FK  string letterNumber  date letterDate  string subject  enum status  datetime submittedAt  datetime decidedAt  int decidedById FK }
    letter_documents { int id PK  int submissionId FK  int version  string storedName  int size }
    letter_reviews { int id PK  int submissionId FK  int reviewerId FK  enum action  text note  datetime createdAt }
    notifications { int id PK  int userId FK  string title  bool isRead }
    activity_logs { int id PK  int userId FK  string action  string entity }
```
