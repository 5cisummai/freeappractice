<script lang="ts">
	import BackToHome from '#lib/components/layout/back-to-home.svelte';
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import HomeSectionDivider from '#lib/components/marketing/home-section-divider.svelte';
	import { resolve } from '$app/paths';

	const changelog = [
		{
			version: '2.0.0',
			date: 'December 30, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Work through lessons at your own pace, get feedback on answers, and resume where you left off',
						'Supporters can study with Dickie by text or voice, follow live captions, and revisit call recaps in chat',
						'Turn on memory to let Dickie remember your study preferences and recurring mistakes. Review saved memories or pause memory in Settings',
						'Where live quizzes are enabled, host a timed quiz or join with a room code. Guests can play with a nickname, and signed-in players can revisit results in their practice history'
					]
				},
				{
					title: 'Improvements',
					items: [
						'The redesigned dashboard brings your courses and the last seven days of practice together',
						'Bookmark questions during quizzes and use the question menu to jump between them',
						'Open Settings without leaving your current page and compare plans or redeem a Supporter code in Billing'
					]
				},
				{
					title: 'Changes',
					items: [
						'Supporter replaces Super and includes personalized lessons, monthly AI credits, and a profile badge',
						'Classrooms, organizations, and study plans have been retired. You can still share quizzes by link'
					]
				}
			]
		},
		{
			version: '1.10.13',
			date: 'December 17, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Multiple-choice practice can now include diagrams in every unit across all 25 supported courses',
						'New diagram formats include slope fields, optics ray diagrams, molecular structures, and robot grids'
					]
				}
			]
		},
		{
			version: '1.10.12',
			date: 'December 16, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Significantly improved the accuracy and labeling of generated graphs and scientific diagrams in practice questions'
					]
				}
			]
		},
		{
			version: '1.10.11',
			date: 'December 15, 2026',
			sections: [
				{
					title: 'Improvements',
					items: ['Free AP Notes returns you to Notes after signing in or signing up']
				},
				{
					title: 'Changes',
					items: [
						'Starting new full-length exams is temporarily unavailable while we prepare improvements'
					]
				}
			]
		},
		{
			version: '1.10.10',
			date: 'November 24, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Settings groups account, appearance, and Super controls into sections with shortcuts to each section',
						'Open Pip from its dedicated page in the app navigation',
						'The study plan page groups tasks by day and prompts you to create a new plan when the current week ends',
						'Question reviewers can see when a question was created in the quality dashboard'
					]
				},
				{
					title: 'Fixes',
					items: [
						'Graded quizzes can start with fewer questions when the selected unit has a small question pool'
					]
				}
			]
		},
		{
			version: '1.10.9',
			date: 'November 19, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Use the microphone in Pip to dictate a message, then review and edit the transcript before sending. Each transcribed recording uses 0.1 Coach credits.'
					]
				},
				{
					title: 'Fixes',
					items: [
						'The app can recover from stale page code after an update by reloading once',
						'The app can start and honor analytics choices in Safari when browser storage is blocked',
						'Public unit pages check sample-question availability with a faster lookup'
					]
				}
			]
		},
		{
			version: '1.10.8',
			date: 'November 12, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Multiple-choice correct answers are no longer clustered on A. In production, 2,094 of 3,306 active questions (63%) had A as correct, versus 28% B, 7% C, and 1% D; options are now shuffled so new and existing questions spread more evenly across A–D'
					]
				}
			]
		},
		{
			version: '1.10.7',
			date: 'November 11, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Full-length exams can start for supported courses, drawing exam-sized multiple-choice and free-response sections that match the official blueprint when the question pool can fill them'
					]
				}
			]
		},
		{
			version: '1.10.6',
			date: 'November 6, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Home highlights today’s study plan task and gives you a button to start it',
						'Browse AP courses and units from the homepage and preview sample questions on supported unit practice pages'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Home shows course progress toward 20 answered questions per subject',
						'Dark mode has a brighter blue accent and clearer separation between surfaces',
						'Settings gives course selections a checkmark and stacks its navigation above the content on narrow screens',
						'Home and Study Plan use matching task buttons, and the homepage Tutor and Coach demos use matching composer shadows'
					]
				}
			]
		},
		{
			version: '1.10.5',
			date: 'November 3, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Desmos calculator is available again on practice question cards',
						'Questions with per-choice explanations show the reasoning beneath each answer after checking',
						'New study guides cover catching up in an AP class, reviewing missed questions, and practicing free responses'
					]
				},
				{
					title: 'Reliability',
					items: ['Fixed an error that could prevent Coach from creating study plans']
				}
			]
		},
		{
			version: '1.10.4',
			date: 'November 1, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Coach can attach TXT, Markdown, CSV, TSV, and JSON files when file input is enabled',
						'First-use guidance uses HintCard popovers with a short queued tour on Home, practice, question tools, and Tutor'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Tutor chat shows a clearer Thinking state and uses the shared message layout',
						'Coach practice question follow-ups render with rich text formatting',
						'Community Discord links open the current invite'
					]
				},
				{
					title: 'Reliability',
					items: ['Coach practice questions stay available more reliably after reloads']
				}
			]
		},
		{
			version: '1.10.3',
			date: 'November 1, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Study group activity feeds only include practice shared by members who have opted in',
						'The standard theme returns after Halloween, with a clearer mobile navigation button and updated error page styling'
					]
				}
			]
		},
		{
			version: '1.10.2',
			date: 'October 31, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'New accounts join the Free AP Practice mailing list after their email is verified'
					]
				}
			]
		},
		{
			version: '1.10.1',
			date: 'October 31, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Exam sessions support timed multiple-choice and free-response sections, save your answers as you work, and show results after submission'
					]
				},
				{
					title: 'Reliability',
					items: ['Coach practice questions recover more reliably from loading failures']
				}
			]
		},
		{
			version: '1.10.0',
			date: 'October 25, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'AP Art History practice covers the required 250 works: choose a content area, identify the title, artist or location, date, and medium, then check your answers against the official identifiers'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Art History answer checking accepts minor typos, reordered words, selected alternate titles, and combined artist and location answers while keeping dates and eras accurate',
						'AP Art History has a dedicated subject hub with official study resources, and subject browsing puts commonly studied courses first'
					]
				}
			]
		},
		{
			version: '1.9.9',
			date: 'October 19, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Practice and quizzes no longer serve questions marked as low quality, including related stimulus-set items when the shared passage or set is the problem'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Free Response grading limits how often you can submit so scoring stays available under heavy use',
						'Guest Tutor chat is more protective when rate limiting is temporarily unavailable'
					]
				}
			]
		},
		{
			version: '1.9.8',
			date: 'October 18, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'After a practice quiz, use Fix my mistakes for a short follow-up quiz on the topics you missed, with a recap of what improved'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Rich text code blocks are easier to read and use, including expand to fullscreen plus clearer copy and download actions',
						'Explanation dialogs stack correctly, and the Correct answer label stays hidden when you already got the question right'
					]
				}
			]
		},
		{
			version: '1.9.7',
			date: 'October 12, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Privacy Policy explains that optional analytics consent also controls Coach usage attribution through Vercel AI Gateway'
					]
				}
			]
		},
		{
			version: '1.9.6',
			date: 'October 10, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Coach supports private image attachments when image input is enabled',
						'Coach web citations appear as source badges, while ordinary links keep their descriptive text'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Physics and math simulations use a dedicated generator, with clearer controls and layouts for smaller screens',
						'Coach activity details collapse when an answer arrives, and simulations appear alongside the response',
						'Coach shortcuts are easier to manage, including removing a selected shortcut with Backspace',
						'Free beta now includes 50 Coach credits per month; Super continues to include 200, and simulation generation counts toward usage'
					]
				}
			]
		},
		{
			version: '1.9.5',
			date: 'September 28, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Coach can open interactive physics and math canvas sims, with a Physics sim shortcut in the composer',
						'Mark a Coach reply as not helpful and optionally share more detail, including recent chat context'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Coach monthly usage is now credits based on AI usage (100 during beta, 200 on Super), and web search adds 0.25 credits',
						'Settings, Super pricing, and terms describe Coach credits instead of message counts',
						'The sidebar Community link opens Discord',
						'Practice mode tabs use shorter labels on small screens'
					]
				}
			]
		},
		{
			version: '1.9.4',
			date: 'September 25, 2026',
			sections: [
				{
					title: 'Improvements',
					items: ['Home and onboarding now use “courses” for your AP selections and practice links']
				}
			]
		},
		{
			version: '1.9.3',
			date: 'September 25, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'A dedicated Study Plan page shows your weekly schedule and progress, with a summary on Home',
						'Pip can ask interactive questions mid-chat, with choices or a written reply before continuing'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Free Response feedback now appears next to each answer, with color cues for how you scored',
						'Study group quizzes and the leaderboard are combined into a compact My Group section on Home',
						'Settings explains that Coach messages using web search count as three toward your monthly allowance'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Email verification keeps your intended destination when you resend a verification email or return to sign in'
					]
				}
			]
		},
		{
			version: '1.9.2',
			date: 'September 22, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Free Response practice now offers task selection for supported courses, with prompts and scoring matched to each task format',
						'MCQ and Free Response question tutoring is now free for everyone',
						'Settings now lets you review saved Tutor memories'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Free Response feedback now shows scores and comments for each task part',
						'Pip has a roomier message composer and shows sources used in its answers',
						'Super now includes 500 Coach messages per month during the free beta and 1,000 on paid plans'
					]
				},
				{
					title: 'Reliability',
					items: [
						'The verification email screen now shows sending progress and reports delivery failures with a retry option'
					]
				}
			]
		},
		{
			version: '1.9.1',
			date: 'September 21, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Refreshed the site footer, legal pages, and recommended practice card',
						'Updated the organization switcher to call study groups “groups”'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Guest quiz results can now be saved to history after signing up',
						'Pages automatically reload after an interrupted module download',
						'Guest quizzes now show a retry option when a result cannot be saved on the device',
						'Public pages remain usable when a session lookup fails'
					]
				}
			]
		},
		{
			version: '1.9.0',
			date: 'September 15, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added a Free Response tab to the authenticated written-response pilot, with a full-session layout for answering, review, and feedback'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Authenticated practice shows Unlimited MCQ, Graded Quizzes, and Free Response when the pilot is enabled',
						'The written-response pilot currently covers AP English Language',
						'Simplified homepage calls to action and error pages, and removed Super from public navigation',
						'Removed the Insights page; weekly study plans remain available in Pip',
						'Removed classmate referral invites and the invite banner on subject pages'
					]
				}
			]
		},
		{
			version: '1.8.5',
			date: 'September 12, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Practice now starts with Practice, then Next question after the first item, and Start quiz for graded quizzes instead of Generate',
						'Homepage, FAQs, and subject pages now describe serving practice questions instead of generating them on click'
					]
				},
				{
					title: 'Reliability',
					items: ['Deleting your account now shows a success confirmation after you are signed out']
				}
			]
		},
		{
			version: '1.8.4',
			date: 'September 11, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Public class and unit practice pages now include a frequently asked questions section tailored to that course or unit'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Simplified the free Super claim dialog so it no longer mentions a monthly message allowance'
					]
				}
			]
		},
		{
			version: '1.8.3',
			date: 'September 9, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Written-response practice, quizzes, and Coach now load on demand, with a retry if the download fails',
						'Practice history details load when you open a row instead of with the full list',
						'Math and code highlighting styles load with the content that needs them instead of on every page'
					]
				},
				{
					title: 'Reliability',
					items: ['Coach sidebar content is fetched only when you open the sidebar']
				}
			]
		},
		{
			version: '1.8.2',
			date: 'September 7, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Refreshed public practice pages with a more focused hero layout and simpler unit navigation'
					]
				},
				{
					title: 'Reliability',
					items: ['Fixed email sign-in and password reset failures when loading linked accounts']
				}
			]
		},
		{
			version: '1.8.1',
			date: 'September 6, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added light, dark, and system theme controls directly to quiz sessions',
						'Added dedicated controls for eliminating and restoring multiple-choice answers during practice'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Refreshed the quiz workspace with more readable question and stimulus text, clearer review controls, and a more compact question navigator',
						'Signed-in students no longer see a signup prompt after completing a quiz',
						'Quiz annotations and reading position now stay scoped correctly as you move between questions'
					]
				},
				{
					title: 'Reliability',
					items: ['Feature flag changes now take effect without stale hourly cache values']
				}
			]
		},
		{
			version: '1.8.0',
			date: 'September 6, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added AP-style stimulus question sets that group related multiple-choice questions around shared passages, data, and diagrams',
						'Added a split reading and question layout so shared stimuli stay visible while you move through a quiz'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Added text highlighting and annotations for shared stimuli, with notes and reading position preserved across related questions',
						'Quiz history now shows the shared stimulus and its diagrams alongside saved questions',
						'Improved guest quiz completion with a clearer correct, incorrect, and unanswered breakdown and a direct sign-up prompt to save progress'
					]
				}
			]
		},
		{
			version: '1.7.13',
			date: 'August 31, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Practice pages now switch classes, units, questions, and quiz modes more reliably when navigating between routes',
						'New accounts are routed into onboarding consistently across email signup and Google sign-in flows',
						'Refreshed the Coach and Pip showcase, Super feature previews, and homepage study visuals with clearer layouts'
					]
				}
			]
		},
		{
			version: '1.7.12',
			date: 'August 30, 2026',
			sections: [
				{
					title: 'Reliability',
					items: [
						'Fixed Google and One Tap login analytics so conversion tracking is no longer email-only',
						'Fixed One Tap signups missing signup completion events',
						'Queued first-answer and funnel events while analytics consent is pending, and kept journey keys aligned across Accept',
						'Stopped double pageview counts when accepting or rejecting analytics, and when cleaning up Google signup URLs',
						'Counted SEO practice page views across in-app navigations between practice pages'
					]
				}
			]
		},
		{
			version: '1.7.11',
			date: 'August 27, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Introduced Pip, an animated study coach with expressive states and a new icon throughout the app',
						'Added page-toolbar controls for starting new Pip chats and switching between conversations'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Updated coach navigation, review actions, prompts, and approval messages to use the consistent Pip branding',
						'Improved Pip chat layout and avatar sizing on smaller screens, with clearer thinking and activity feedback'
					]
				},
				{
					title: 'Reliability',
					items: ['Improved quiz generation state handling to prevent stale loading feedback']
				}
			]
		},
		{
			version: '1.7.10',
			date: 'August 26, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Reworked graded and shared quizzes into a focused full-screen experience with clear progress navigation, review, and score summaries',
						'Added an answer eliminator for crossing out choices and text highlighting for passages and prompts'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Improved keyboard navigation, focus handling, and screen-reader support throughout quiz sessions',
						'Improved quiz loading, retry, and leave-quiz flows'
					]
				}
			]
		},
		{
			version: '1.7.9',
			date: 'August 25, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Improved the reliability of loading older practice questions',
						'Polished public-page badges and study-group signup calls to action'
					]
				}
			]
		},
		{
			version: '1.7.8',
			date: 'August 24, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added a Progress dashboard with course filters, mastery and accuracy views, practice trends, and activity history',
						'Added weekly Insights with personalized focus areas and a study calendar for Super students'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Weekly Insights now refresh automatically on Saturdays instead of requiring a manual refresh'
					]
				}
			]
		},
		{
			version: '1.7.7',
			date: 'August 21, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Improved Coach sidebar reliability while navigating between app pages',
						'Improved Coach conversation loading and recovery when a conversation cannot be loaded'
					]
				}
			]
		},
		{
			version: '1.7.6',
			date: 'August 19, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added a Coach sidebar so Super students can get help without leaving their current study page',
						'Added quick Coach actions for practice questions, study plans, next steps, and progress reviews',
						'Coach now asks for approval before applying changes to goals or study plans'
					]
				}
			]
		},
		{
			version: '1.7.5',
			date: 'August 18, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added Flash, Balanced, and Deep response modes for Coach',
						'Added helpful and not-helpful feedback controls for Coach responses'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Improved the accessibility and performance of diagrams shown in practice questions'
					]
				}
			]
		},
		{
			version: '1.7.4',
			date: 'August 17, 2026',
			sections: [
				{
					title: 'Reliability',
					items: [
						'Added a static hero background for browsers without WebGL2 support',
						'Fixed the automated user-name cleanup step used during database migrations'
					]
				}
			]
		},
		{
			version: '1.7.3',
			date: 'August 17, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Unified theme preferences so System mode follows your device color scheme everywhere',
						'Improved the Materials empty state with clearer guidance for owners and group members',
						'Limited account names to 64 characters and cleaned up existing overlength names'
					]
				}
			]
		},
		{
			version: '1.7.2',
			date: 'August 17, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Refreshed the homepage hero with new light and dark visual treatments',
						'Improved the landing page layout, typography, and responsive presentation'
					]
				}
			]
		},
		{
			version: '1.7.1',
			date: 'August 16, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added a Materials area for browsing shared practice sets and group study resources',
						'Added clearer quiz sharing controls for copying links and attaching practice sets to a group'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Improved shared-set permissions, group member progress, streaks, and leaderboard loading',
						'Improved onboarding and age-confirmation handling for new and returning students'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Hardened API validation, feedback limits, subject updates, and rate-limit responses'
					]
				}
			]
		},
		{
			version: '1.7.0',
			date: 'August 16, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added group workspaces with invitations, member management, group switching, and a shared dashboard',
						'Added organization leaderboards and member progress views',
						'Added in-app feedback submission and an admin feedback management dashboard',
						'Refreshed onboarding with AP subject selection and study goals'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Improved practice navigation, tabs, and group-oriented app navigation',
						'Improved account age confirmation and shared practice set access checks'
					]
				}
			]
		},
		{
			version: '1.6.9',
			date: 'August 14, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Redesigned the homepage with a full-bleed hero, inline practice, and dedicated Unlimited and Super sections',
						'Added a scripted Coach chat demo and live tutor preview on the landing page',
						'Added a student stories carousel with real AP score highlights',
						'Coach conversations now get short auto-generated titles after the first exchange'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Unified homepage FAQ content and JSON-LD, with school-year guidance instead of summer-only copy',
						'Reorganized the question bank into MCQ and FRQ modules with clearer serving boundaries',
						'Consolidated Super feature access through request-scoped authorization',
						'Polished question cards, practice shell state, fonts, and marketing section styling'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Improved server logging and hook error handling',
						'Refined question pool refill and inventory orchestration'
					]
				}
			]
		},
		{
			version: '1.6.8',
			date: 'August 12, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added a Super admin dashboard for reviewing subscriptions, grants, AI usage, and failed cleanup jobs',
						'Added admin controls for managing user roles, Super access, and free-beta grants'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Improved admin data tables, action menus, and feedback when admin data cannot be loaded',
						'Added clearer error handling and retry actions for failed Super maintenance jobs'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Prevented duplicate indefinite Super grants with a database uniqueness constraint'
					]
				}
			]
		},
		{
			version: '1.6.7',
			date: 'August 12, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added shareable practice sets with public links and a dedicated shared-quiz experience',
						'Students can take shared quizzes without an account, then sign up to save their score and progress'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Improved quiz session state, validation, persistence, and result handling',
						'Added rate limiting and integrity checks for shared practice set creation',
						'Polished practice question actions and navigation for shared sessions'
					]
				}
			]
		},
		{
			version: '1.6.6',
			date: 'August 11, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added graded quizzes with configurable question counts, scoring, completion summaries, and history',
						'Added persistent Coach conversations with switching, reload continuity, diagrams, and richer activity feedback',
						'Added Super Tutor experiences for personalized question and FRQ support',
						'Added code-block copy/download tools and enhanced rich-text rendering'
					]
				},
				{
					title: 'Bug Fixes',
					items: [
						'Improved history filtering, quiz labels, result sorting, and detail displays',
						'Added smoother tab transitions with reduced-motion support'
					]
				},
				{
					title: 'Documentation',
					items: ['Updated privacy disclosures for persistent conversations and stored activity']
				}
			]
		},
		{
			version: '1.6.5',
			date: 'August 10, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Practice questions can now include clear, exam-style diagrams when a visual makes the concept easier to understand',
						'Diagrams appear directly in the question card and stay readable across screen sizes'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Questions stay more closely aligned with the AP class and unit you selected',
						'Improved question variety helps repeated practice cover a wider range of concepts',
						'The homepage loads faster when you return for another practice session'
					]
				}
			]
		},
		{
			version: '1.6.3',
			date: 'August 9, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Coach now includes AP curriculum knowledge for more useful, course-aware study guidance',
						'Removed the calculator and reference sheet tools from practice sessions'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Moved question storage from legacy S3-backed paths into Neon PostgreSQL for a more durable serving library'
					]
				}
			]
		},
		{
			version: '1.6.2',
			date: 'August 8, 2026',
			sections: [
				{
					title: 'Improvements',
					items: ['Sped up the questions API so practice sessions load the next question faster']
				}
			]
		},
		{
			version: '1.6.1',
			date: 'August 7, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Improved Coach chat with clearer message layout, loading states, and follow-up prompts',
						'Streamlined Super setup steps and hid beta pricing for free users',
						'Normalized marketing page class ordering for consistency across pricing and features'
					]
				}
			]
		},
		{
			version: '1.6.0 - Super Beta',
			date: 'August 6, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Introduced Super membership with personalized multiple-choice and written-response tutoring, Coach, Insights, and weekly study plans',
						'Added optional tutor memory that keeps stable learning preferences and recurring misconceptions across sessions',
						'Coach now reads and writes the same memory store as the tutor, so planning and tutoring stay aligned',
						'Opened a Super free beta with an explicit claim flow and monthly personalized message limits',
						'Super settings now surface billing issues so students can resolve payment problems without leaving the app'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Refreshed Super pricing and marketing pages to explain membership benefits more clearly',
						'Polished the Coach chat layout and tool activity headers for a clearer coaching flow',
						'Centralized AI model configuration and moved tutoring onto Luna'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Hardened Super lifecycle handling, memory retention cleanup, and personalization controls',
						'Added stronger rate limiting and per-turn usage for Super AI requests'
					]
				}
			]
		},
		{
			version: '1.5.4',
			date: 'August 4, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Settings now includes subject selection so students can choose which AP classes to practice',
						'Practice history supports search and filters for faster review of past work'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Clarified onboarding subject descriptions and empty states across the signed-in app',
						'Streamlined dashboard and progress layouts, and added a Settings link in the sidebar',
						'Tightened question-card spacing and utility actions for everyday practice'
					]
				},
				{
					title: 'Changes',
					items: [
						'Removed AP PE from supported courses and practice content',
						'Removed realistic mode from practice configuration'
					]
				},
				{
					title: 'Fixes',
					items: ['Fixed signup completion navigation so new accounts land in the app reliably']
				}
			]
		},
		{
			version: '1.5.3',
			date: 'August 3, 2026',
			sections: [
				{
					title: 'Question Pool',
					items: [
						'Expanded the durable question library across every supported AP class and unit, using the published per-course targets as the source of truth',
						'Added bulk written-response generation and validation so FRQ pools can be filled as reliably as multiple-choice pools',
						'Previously created local questions are now linked or archived before migration instead of being lost'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Question generation now defaults to GPT-5.6 Luna',
						'Batch results recheck live targets before saving, preventing delayed jobs from overfilling a class and unit',
						'Added a verified, reversible migration path to isolated production question collections while preserving the previous collections for rollback',
						'Removed retired synchronous-cache code and metrics so live requests only select from the prepared pool while workers handle generation'
					]
				}
			]
		},
		{
			version: '1.5.2',
			date: 'August 3, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Refreshed the signed-in dashboard, sidebar, and navigation for a clearer everyday study flow',
						'Settings now includes a clear-practice-data action with safer confirmation and feedback',
						'Analytics consent can be reviewed and reset more reliably'
					]
				},
				{
					title: 'Reliability',
					items: [
						'Expanded Sentry error reporting while keeping development activity out of production monitoring',
						'Improved analytics event handling and deployment type-check configuration'
					]
				}
			]
		},
		{
			version: '1.5.1',
			date: 'July 19, 2026',
			sections: [
				{
					title: 'Fixes',
					items: [
						'Fixed a homepage server error caused by a browser-oriented HTML sanitizing dependency being loaded on the server'
					]
				},
				{
					title: 'Engineering',
					items: [
						'Replaced the legacy deployment webhook check with continuous lint, type-check, unit-test, and production-build verification',
						'Simplified practice experiment handling and improved release documentation checks'
					]
				}
			]
		},
		{
			version: '1.5.0',
			date: 'July 18, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added authenticated written-response practice with course-specific formats, structured scoring rubrics, and saved attempts',
						'Written-response availability can be rolled out safely through the existing feature-flag system'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Unified multiple-choice and written-response practice around shared layouts and simpler route loading',
						'Improved account cleanup, data deletion behavior, architecture documentation, and question-quality review tooling'
					]
				}
			]
		},
		{
			version: '1.4.8',
			date: 'July 18, 2026',
			sections: [
				{
					title: 'Fixes',
					items: [
						'Fixed live question generation failing with a 500 when the OpenAI structured-output schema treated progressive hints as optional',
						'Question card now shows a clear retryable error state instead of a blank panel when generation fails'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Structured AI schemas for question generation are checked at module load so incompatible optional fields fail fast in tests and startup',
						'Added unit and mocked pipeline coverage for MCQ generation schema compatibility and persistence'
					]
				}
			]
		},
		{
			version: '1.4.7',
			date: 'July 16, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Redesigned Settings page brings practice, appearance, privacy, account, and release details into one easier-to-scan view',
						'Email verification, email changes, password resets, and account deletion now provide clearer confirmation and recovery flows',
						'Password limits and authentication request limits are now applied consistently for safer, more reliable account access',
						'Practice and navigation layouts work more smoothly across screen sizes, including fullscreen question mode'
					]
				},
				{
					title: 'Fixes',
					items: [
						'Email delivery failures now surface clear feedback so verification and recovery attempts do not fail silently',
						'AI tutor replies stop cleanly when the tutor is closed or Escape is pressed'
					]
				}
			]
		},
		{
			version: '1.4.6',
			date: 'July 14, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Realistic mode gives practice questions a cleaner, exam-style presentation and remembers your preference',
						'Choose a custom range of units for mixed-unit practice instead of practicing one unit or every unit',
						'Share your current class or unit practice page, or invite a classmate from the app sidebar',
						'Flag a wrong answer, unclear question, or unclear explanation directly after reviewing a question'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Bug reports now stay open with a clear confirmation after they are submitted',
						'Sign-up and password forms work better with browser autofill and password managers',
						'Practice history rows can be opened with the keyboard, and copying a question ID now shows success or failure feedback'
					]
				},
				{
					title: 'Fixes',
					items: ['Closing the AI tutor now stops its active reply instead of leaving it running']
				}
			]
		},
		{
			version: '1.4.5',
			date: 'July 11, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Practice is clearer: pick an AP class and unit, then generate — no extra topic setup',
						'AI tutor chats are more reliable, with safer limits so long or stuck replies don’t hang forever',
						'Old topic practice links (like photosynthesis or limits) now open the matching unit page instead of a dead end'
					]
				},
				{
					title: 'Changes',
					items: [
						'Custom-topic question generation has been removed so every question stays tied to a real AP unit'
					]
				}
			]
		},
		{
			version: '1.4.4',
			date: 'July 9, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Question pool now excludes previously seen question IDs so practice sessions feel fresher',
						'Refreshed sidebar user menu with avatar, settings shortcut, and sign-out',
						'Dedicated theme toggle in the app shell (light, dark, and system)'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Streamlined question pool and cache handling for faster, more reliable delivery',
						'Simplified admin cache dashboard aligned with the updated pool structure',
						'History in Progress sorts consistently across paginated results',
						'Daily streaks now count by your local calendar day',
						'Cleaner landing page with simplified background styling',
						'Dark mode color refinements and sidebar layout polish'
					]
				},
				{
					title: 'Fixes',
					items: [
						'More reliable attempt recording with validated question IDs and answer data',
						'Capped attempt timing to prevent outlier values from skewing stats',
						'History detail drawer spacing and layout fixes'
					]
				}
			]
		},
		{
			version: '1.4.3',
			date: 'June 24, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Practice landing pages for every AP class, unit, and topic at /practice — easier to find and share study pages',
						'Practice hub navigation to browse units, featured topics, and jump to related pages',
						'Public generation stats on /stats showing how many questions have been created across subjects'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Breadcrumbs and clearer navigation on practice pages',
						'Related links on blog posts to surface more study resources',
						'Updated footer with contact links and more consistent site navigation',
						'Simplified settings by removing the font size control',
						'Cleaner question history table in the Progress tab'
					]
				},
				{
					title: 'Fixes',
					items: ['Practice page and question card bug fixes']
				}
			]
		},
		{
			version: '1.4.2',
			date: 'June 23, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Google One Tap sign-in for faster account access',
						'Redesigned question history in Progress — sortable table, detail view, and pagination',
						'Refreshed practice subject pages with a cleaner layout',
						'Blog posts now show cover images',
						'Homepage aspiring-students section with auto-scrolling highlights',
						'Consistent hero headers across public pages (about, changelog, stats, and more)'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Updated about page',
						'Refined app sidebar layout',
						'Homepage features section refresh',
						'App-wide toast notifications for action feedback',
						'Progress and history page polish'
					]
				},
				{
					title: 'Fixes',
					items: [
						'Fixed AI tutor display in fullscreen question mode',
						'Fixed broken Resources link in the app',
						'Settings reset and question flow reliability fixes'
					]
				},
				{
					title: 'Changes',
					items: [
						'Practice focused on multiple-choice questions (written-response/FRQ mode removed)',
						'Simplified settings by removing unused options'
					]
				}
			]
		},
		{
			version: '1.4.1',
			date: 'June 19, 2026',
			sections: [
				{
					title: 'Authentication',
					items: [
						'Migrated authentication fully to Better Auth, replacing custom JWT handling with secure session cookies',
						'Google sign-in, email/password, verification, and password reset now flow through Better Auth',
						'User data APIs moved from /api/auth/* to /api/me/*; legacy auth endpoints removed',
						'Server-side session loading for app routes, with trusted-origin and callback URL hardening'
					]
				},
				{
					title: 'Infrastructure',
					items: [
						'Docker Compose config for local MongoDB during auth development',
						'Updated environment variables and README for Better Auth setup'
					]
				}
			]
		},
		{
			version: '1.4.0',
			date: 'June 18, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Question history in the Progress tab with pagination for signed-in users',
						'Summer study guide at /summer with a 4-week Unit 1 preview plan',
						'Homepage aspiring-students section and refreshed messaging around course planning',
						'Two new blog posts: Which APs to take and Summer AP study plan',
						'Skip-to-main-content link for keyboard and screen-reader users',
						'PageShell layout component for consistent app page structure'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Migrated AI question generation and tutoring to the Vercel AI SDK',
						'Refactored authenticated API routes with shared auth and error-handling helpers',
						'Updated privacy and terms pages',
						'Typography refresh across marketing pages',
						'Switched package manager to Bun',
						'GitHub Actions workflow for Afterlane deploy verification'
					]
				},
				{
					title: 'Fixes',
					items: [
						'Fixed topbar menu stacking above animated hero content',
						'Removed unused progress-detailed API endpoint and dead UI components'
					]
				},
				{
					title: 'Testing',
					items: ['Playwright test ensuring unauthenticated users are redirected from history']
				}
			]
		},
		{
			version: '1.3.6',
			date: 'May 17, 2026',
			sections: [
				{
					title: 'Fixes',
					items: ['Bug fixes and edge-case handling across practice and account flows']
				},
				{
					title: 'AI',
					items: [
						'Model upgrades for question generation, batch analysis, and tutor responses (gpt-5.4-mini)'
					]
				},
				{
					title: 'Stability',
					items: ['Stability improvements for reliability, performance, and error recovery']
				}
			]
		},
		{
			version: '1.3.5',
			date: 'April 24, 2026',
			sections: [
				{ title: 'New Features', items: ['Added AP Spanish support'] },
				{ title: 'Fixes', items: ['Bug fixes'] },
				{
					title: 'Security',
					items: [
						'Security hardening',
						'Refactored Content Security Policy (CSP) handling for Svelte'
					]
				}
			]
		},
		{
			version: '1.3.4',
			date: 'April 16, 2026',
			sections: [
				{
					title: 'New Features',
					items: ['Added a stats API and a new stats page at /stats']
				},
				{
					title: 'Fixes',
					items: ['Fixed UI inconsistencies across various pages']
				},
				{
					title: 'Removals',
					items: ['Removed incorrect reference sheets']
				}
			]
		},
		{
			version: '1.3.3',
			date: 'April 6, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'Added enhancements to the calculator experience',
						'Improved reference sheets with better navigation and display'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Optimized code for better performance and reuse across components',
						'Refined practice handling with slight quality improvements'
					]
				}
			]
		},
		{
			version: '1.3.2',
			date: 'April 3, 2026',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Questions now rarely repeat the same topics within a unit',
						'Improved mobile responsiveness for blog posts',
						'Added quick actions to blog posts',
						'Improved styling of the about page'
					]
				}
			]
		},
		{
			version: '1.3.1',
			date: 'April 1, 2026',
			sections: [
				{
					title: 'New Additions',
					items: ['Added a blog with 4 articles so far', 'Added an about page']
				},
				{
					title: 'Improvements',
					items: [
						'Fixed mobile responsive design on the topbar and sidebar',
						'Fixed inconsistent design for logged in users',
						'Improved accessibility with better ARIA attributes and keyboard navigation',
						'Improved consistency of UI elements across pages, including buttons and links',
						'Improved SEO optimization with better meta tags and structured data'
					]
				}
			]
		},
		{
			version: '1.3.0',
			date: 'March 31, 2026',
			sections: [
				{
					title: 'Major Changes',
					items: ['Migrated project to SvelteKit while keeping compatible APIs']
				},
				{
					title: 'New Features',
					items: [
						'Added a new dashboard for loggin in users including a home, practice, progress and settings page',
						'Added practice improvements for logged in users'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Optimized SvelteKit integration for faster page loads and better routing',
						'Fixed awkward UI for practicing questions on mobile devices'
					]
				}
			]
		},
		{
			version: '1.2.2',
			date: 'March 26, 2026',
			sections: [
				{
					title: 'Changes',
					items: [
						'Added more settings options for a better user experience',
						'Improved code security across the application'
					]
				},
				{
					title: 'Warning',
					items: [
						'Version 1.3.0 will migrate the project to SvelteKit while keeping compatible APIs'
					]
				}
			]
		},
		{
			version: '1.2.1',
			date: 'March 2, 2026',
			sections: [
				{
					title: 'Fixes',
					items: [
						'Fixed UI errors and topbar consistency across pages',
						'Fixed no settings button when not logged in',
						'Fixed questions not being saved properly'
					]
				},
				{
					title: 'Changes',
					items: [
						'Code now renders using highlight.js with tokyo night theme',
						'Icons changed to consistent solid svgs'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Optimized more code, and also cleaned it up',
						'Improved prompting for tutor responses, prohibiting it from giving answers',
						'404 error directs to "Not Found" page'
					]
				},
				{
					title: 'Technical',
					items: [
						'Changed server security to helmet.js',
						'Changed request logging to use the structured server logger'
					]
				}
			]
		},
		{
			version: '1.2.0',
			date: 'February 20, 2026',
			sections: [
				{
					title: 'Changes',
					items: [
						'Project is now Open-Source, repo at github.com/5cisummai/freeappractice',
						'Added optional analytics preference controls'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Optimized backend code, removing depricated features',
						'Updated node modules to lastest versions'
					]
				}
			]
		},
		{
			version: '1.1.1',
			date: 'January 25, 2026',
			sections: [
				{
					title: 'Fixes',
					items: [
						'Fixed UI errors and topbar consistency across pages',
						'Improved SEO optimization across pages'
					]
				}
			]
		},
		{
			version: '1.1.0 - Update',
			date: 'January 22, 2026',
			sections: [
				{
					title: 'New Features',
					items: [
						'User accounts: track progress and stats across devices',
						'New AI Tutor: interactive assistant to help with questions and explanations'
					]
				},
				{
					title: 'Fixes',
					items: [
						'Bug fix for question progress tracker',
						'Mobile responsiveness fixes',
						'Theme consistency and messy UI fixes',
						'Fixed question caching consistency'
					]
				},
				{
					title: 'Improvements',
					items: [
						'Greatly improved question generation accuracy',
						'Performance improvements with dynamic JS loading and HTML components model'
					]
				},
				{
					title: 'Technical',
					items: [
						'Server logging improved for better diagnostics and observability',
						'Every-question storage now backed by AWS S3 (durable, searchable storage)',
						'Updated privacy handling for account data and S3 storage guidance',
						'Dependency and build improvements to reduce runtime module issues'
					]
				}
			]
		},
		{
			version: '1.0.2',
			date: 'January 4, 2026',
			sections: [
				{
					title: 'Fixes',
					items: ['Fixed critical bug that prevented user from getting questions']
				},
				{
					title: 'Improvements',
					items: [
						'Fixed theme consistency across pages',
						'Fixed UI consistency across pages.',
						'Focus Mode UI improvements'
					]
				}
			]
		},
		{
			version: '1.0.1',
			date: 'January 3, 2026',
			sections: [
				{
					title: 'Improvements',
					items: ['Fixed mobile responsiveness.']
				}
			]
		},
		{
			version: '1.0.0 - Stable Release',
			date: 'December 28, 2025',
			sections: [
				{
					title: 'Major Features',
					items: [
						'Intelligent hybrid caching system: Instant first question from database cache, fresh AI-generated questions for subsequent requests',
						'Smart prefetch system: Next question pre-generates in the background while you review the current one',
						'Enhanced question variety: Each new question uses a random unit selection for maximum diversity',
						'MongoDB question cache with automatic background refresh',
						'Seamless provider fallback: Automatically switches from local to OpenAI if local model fails'
					]
				},
				{
					title: 'Performance Improvements',
					items: [
						'First question now loads instantly from pre-cached database',
						'Subsequent questions appear instantly from client-side prefetch cache',
						'Background refresh keeps database cache up-to-date without blocking user requests',
						'Optimized API architecture with service layer separation',
						'Rate limiting (20 req/min) for OpenAI provider to manage costs'
					]
				},
				{
					title: 'Bug Fixes',
					items: [
						'Fixed MongoDB connection errors with deprecated options',
						'Resolved provider variable scope issues in error handling',
						'Fixed LaTeX rendering issues with proper JSON escaping',
						'Corrected cache key behavior when switching between classes/units'
					]
				},
				{
					title: 'Technical Details',
					items: [
						'Refactored API to accept className and unit parameters directly',
						'Implemented skipCache parameter for prefetch vs initial request control',
						'Database cache always uses OpenAI for consistent quality',
						'Client-side hasShownFirstQuestion flag for session state management',
						'Unit range handling now correctly picks random units for variety'
					]
				},
				{
					title: 'Warnings',
					items: [
						'Some cached questions may be of lower quality as they were generated with earlier, less refined prompts. New questions generated after this update will use the latest improved prompts for better accuracy and relevance.',
						'Some cached questions may contain formatting issues due to previous JSON escaping bugs. New questions will have correct formatting.'
					]
				}
			]
		},
		{
			version: '0.9.4 - Beta',
			date: 'December 19, 2025',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Questions are now more accurate per class and per unit',
						'More data for questions to be created on'
					]
				},
				{
					title: 'Changes',
					items: ['Added Advertisements to run when ever it is not testing times']
				}
			]
		},
		{
			version: '0.9.3 - Beta',
			date: 'December 16, 2025',
			sections: [
				{
					title: 'Fixes',
					items: [
						'Changelog page now follows the correct color theme',
						'Settings button now toggles the setting modal rather than just opening it'
					]
				},
				{
					title: 'Changes',
					items: [
						'More complex subjects now use gpt-5-mini instead of o4-mini',
						'Order of elements in footer changed'
					]
				},
				{
					title: 'Improvements',
					items: [
						'New show/hide button for the progress sidebar',
						'How to use section now more interactive'
					]
				}
			]
		},
		{
			version: '0.9.2 - Beta',
			date: 'December 15, 2025',
			sections: [
				{
					title: 'Changes',
					items: ['Removed info about AI provider while a question is showning']
				},
				{
					title: 'Improvements',
					items: [
						'Improved prompt wording to enhance formatting in answer choices and explanations',
						'Added a "Show Explanation" toggle for referring back to explanations'
					]
				}
			]
		},
		{
			version: '0.9.1 - Beta',
			date: 'December 15, 2025',
			sections: [
				{
					title: 'Improvements',
					items: [
						'Improved unit selection logic for "All Units" and custom range modes',
						'Questions now randomly select a single unit from the range instead of trying to cover multiple units',
						'Better question quality by focusing on specific unit content'
					]
				}
			]
		},
		{
			version: '0.9.0 - Beta',
			date: 'December 15, 2025',
			sections: [
				{
					title: 'Initial Release',
					items: [
						'Launch of FreeAPPractice.org (Beta)',
						'Support for 20+ AP subjects',
						'AI-powered question generation',
						'Dual provider support: Local (LM Studio) and OpenAI',
						'Real-time feedback and detailed explanations',
						'Customizable theme (Light/Dark/System)',
						'Local progress tracking',
						'Focus Mode for distraction-free practice',
						'Customizable unit range selection with range slider',
						'Progress tracking sidebar showing performance metrics',
						'Math rendering with KaTeX for equation display',
						'Code syntax highlighting with Highlight.js',
						'Question caching for improved performance',
						'Responsive design for mobile and desktop devices',
						'Comprehensive FAQ and documentation',
						'Bug report feature for user feedback',
						'Privacy-focused design with local data storage'
					]
				}
			]
		}
	];
</script>

<svelte:head>
	<title>Changelog | Free AP Practice</title>
	<meta name="description" content="Changelog and release notes for Free AP Practice" />
	<meta name="author" content="FreeAPPractice.org" />
	<meta name="robots" content="index, follow" />
	<link rel="canonical" href="https://freeappractice.org/changelog" />
	<meta property="og:type" content="website" />
	<meta property="og:url" content="https://freeappractice.org/changelog" />
	<meta property="og:title" content="Changelog | Free AP Practice" />
	<meta property="og:description" content="Changelog and release notes for Free AP Practice" />
	<meta property="og:image" content="https://freeappractice.org/logo.png" />
	<meta property="og:site_name" content="FreeAPPractice.org" />
	<meta property="og:locale" content="en_US" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:url" content="https://freeappractice.org/changelog" />
	<meta name="twitter:title" content="Changelog | Free AP Practice" />
	<meta name="twitter:description" content="Changelog and release notes for Free AP Practice" />
	<meta name="twitter:image" content="https://freeappractice.org/logo.png" />
</svelte:head>

<EditorialPage
	title="Changelog"
	description="Release notes and updates for Free AP Practice."
	meta="Last Updated: December 30, 2026"
>
	<div>
		{#each changelog as entry (entry.version)}
			<article class="mx-auto max-w-4xl space-y-4 px-5 py-12 sm:px-8 lg:px-10">
				<div
					class="flex flex-col space-y-1 sm:flex-row sm:items-baseline sm:justify-between sm:space-y-0"
				>
					<h2 class="font-display text-3xl font-medium tracking-tight">{entry.version}</h2>
					<time class="text-sm text-muted-foreground">{entry.date}</time>
				</div>

				<div class="space-y-6">
					{#each entry.sections as section (section.title)}
						<div class="space-y-2">
							<h3 class="text-lg font-semibold">{section.title}</h3>
							<ul class="list-disc space-y-2 pl-5 leading-7 text-muted-foreground">
								{#each section.items as item (item)}
									<li>{item}</li>
								{/each}
							</ul>
						</div>
					{/each}
				</div>
			</article>
			{#if entry !== changelog[changelog.length - 1]}
				<HomeSectionDivider />
			{/if}
		{/each}
	</div>

	<div class="mx-auto mt-16 max-w-4xl px-5 sm:px-8 lg:px-10">
		<section class="rounded-2xl border border-border bg-muted/30 px-6 py-8">
			<h2 class="text-xl font-semibold tracking-tight">Explore the site</h2>
			<p class="mt-2 text-sm text-muted-foreground">
				Jump to the pages mentioned throughout these release notes.
			</p>
			<ul class="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
				<li>
					<a href={resolve('subjects')} class="underline-offset-2 hover:underline">Subjects</a>
				</li>
				<li>
					<a href={resolve('summer')} class="underline-offset-2 hover:underline">Summer guide</a>
				</li>
				<li>
					<a href={resolve('stats')} class="underline-offset-2 hover:underline">Stats</a>
				</li>
				<li>
					<a href={resolve('blog')} class="underline-offset-2 hover:underline">Blog</a>
				</li>
			</ul>
		</section>
	</div>
	<div class="mt-10 text-center"><BackToHome /></div>
</EditorialPage>
