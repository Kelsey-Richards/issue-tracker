# BugHive Permissions

## Permission table

Yes means the role has permission. A dash means the role does not have that permission.

| What a person does                           | Permission         | Dev         | BA          | QA          | PM          | TM          | Why                      |
| -------------------------------------------- | ------------------ | ----------- | ----------- | ----------- | ----------- | ----------- | ------------------------ |
| Read issues                                  | Any signed-in user | Yes         | Yes         | Yes         | Yes         | Yes         | Judgment                 |
| Create an issue                              | issue:create       | Yes         | Yes         | Yes         | Yes         | Yes         | Req 3                    |
| Add a comment                                | comment:create     | Yes         | Yes         | Yes         | Yes         | Yes         | Req 5                    |
| Classify an issue                            | issue:classify     | -           | Yes         | -           | -           | -           | Req 6                    |
| Close an issue                               | issue:close        | -           | Yes         | -           | -           | -           | Req 10                   |
| Assign an issue                              | issue:assign       | -           | Yes         | -           | Yes         | Yes         | Judgment                 |
| Add a test case                              | testCase:create    | -           | -           | Yes         | -           | -           | Req 7                    |
| Mark a test case passed or failed            | testCase:setResult | -           | -           | Yes         | -           | -           | Req 7                    |
| Log hours worked on an issue                 | timeLog:create     | Yes         | -           | -           | -           | -           | Req 8                    |
| Change someone's role                        | user:set-role      | -           | -           | -           | -           | Yes         | Judgment                 |
| Delete an issue                              | issue:delete       | -           | -           | -           | -           | Yes         | Updated permission       |
| Delete another person's comment              | comment:deleteAny  | -           | -           | -           | -           | -           | Judgment                 |
| Edit an issue's title, description, or steps | Author only        | Conditional | Conditional | Conditional | Conditional | Conditional | Ownership                |
| Change an issue's priority                   | Author only        | Conditional | Conditional | Conditional | Conditional | Conditional | Ownership                |
| Move an issue to open or in-progress         | Assigned user only | Conditional | Conditional | Conditional | Conditional | Conditional | Ownership                |
| Generate and accept an AI summary            | issue:summarize    | Yes         | Yes         | Yes         | Yes         | Yes         | Final project AI feature |
| View ranked issues                           | vote:view          | Yes         | Yes         | Yes         | Yes         | Yes         | Final project wildcard   |
| Vote on an issue                             | vote:create        | Yes         | Yes         | Yes         | Yes         | Yes         | Final project wildcard   |
| Remove your own vote                         | vote:deleteOwn     | Yes         | Yes         | Yes         | Yes         | Yes         | Final project wildcard   |
| Remove another person's vote                 | vote:deleteAny     | -           | -           | -           | -           | Yes         | Final project wildcard   |

## Role abbreviations

- Dev: Developer
- BA: Business Analyst
- QA: Quality Analyst
- PM: Product Manager
- TM: Technical Manager

## Ownership rules

Some actions require more than having the correct role. The backend also checks who created an issue or who is assigned to it.

| Action                                       | Additional requirement                                                                   |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Edit an issue's title, description, or steps | Only the issue's author                                                                  |
| Change an issue's priority                   | Only the issue's author                                                                  |
| Move an issue to open or in-progress         | Only the assigned user                                                                   |
| Assign an issue                              | The person receiving the issue must be a Developer, Business Analyst, or Quality Analyst |
| Add a test case                              | Only a Quality Analyst assigned to the issue                                             |
| Mark a test case passed or failed            | Only a Quality Analyst assigned to the issue                                             |
| Log hours worked                             | Only a Developer assigned to the issue                                                   |
| Record fix information                       | Only a Developer assigned to the issue                                                   |
| Remove your own vote                         | The vote must belong to the signed-in user                                               |
| Change someone's role                        | Only a Technical Manager, and they cannot change their own role                          |

## Gaps and judgment calls

- **Product Manager:** Product Managers can assign issues to team members. This helps organize work and make sure issues are handled by the right people.

- **Technical Manager:** Technical Managers can assign issues, manage user roles, delete issues, and remove other users' votes. These additional permissions allow them to manage the workspace.

- **Deleting issues:** Technical Managers are the only role allowed to delete issues. When an issue is deleted, its associated votes are also removed.

- **Closing issues:** Only Business Analysts can close issues. Other roles cannot close issues through the API.

- **Deleting comments:** No role can delete another person's comments because we want to preserve the issue's history.

- **Changing priority:** Only the person who created an issue can change its priority. This keeps editing permissions consistent with the rule that only the author may edit issue details.

## Registration and new accounts

Users can create an account through the registration page using their name, email, and password.

New accounts do not receive one of the five BugHive roles automatically. They can read issues but do not receive role-based permissions until a Technical Manager assigns them a role.

Users cannot choose their own role during registration or promote themselves through the role assignment endpoint.

## AI Issue Summarizer

All five roles can generate and accept AI summaries.

The AI generates a short summary and up to three key points based on the issue's title and description. Users can review, accept, or cancel the suggestion.

The generated summary is not saved until the user accepts it. Accepted summaries are stored with information about who accepted them and when.

## Issue Voting

All five roles can view ranked issues, vote on issues, and remove their own votes.

Each user can vote on an issue once. Votes are stored in MongoDB and remain after refreshing the page.

Technical Managers have the additional ability to view voter names and remove other users' votes.

## Permission enforcement

The frontend uses the shared permission definitions to control which features and actions are available to users.

The backend checks permissions and ownership rules before allowing protected actions. Unauthorized requests are rejected, even if someone attempts to bypass the frontend.

The permission definitions are maintained in `src/permissions.ts`.
