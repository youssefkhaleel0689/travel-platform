import { Types } from 'mongoose';
import { AuditLog } from '../audit/schemas/audit-log.schema';
import { PostStatus } from '../blog/blog.constants';
import { CommentsService } from '../blog/comments.service';
import { PostsService } from '../blog/posts.service';
import { Comment } from '../blog/schemas/comment.schema';
import { Like } from '../blog/schemas/like.schema';
import { Post } from '../blog/schemas/post.schema';
import { ContentType } from '../common/moderation/content-moderation.port';
import { MediaTargetType } from '../media/media.constants';
import { MediaMetadata } from '../media/schemas/media-metadata.schema';
import { ModerationService } from '../moderation/moderation.service';
import { ReportReason } from '../moderation/report.enums';
import { Report } from '../moderation/schemas/report.schema';
import { type EvalContext, upload } from './eval-context';
import { drawJpeg, drawPng } from './eval-images';

type Stored<T> = T & { _id: Types.ObjectId };

interface PostSpec {
  seedId: string;
  author: string;
  title: string;
  body: string;
  tags: string[];
  draft?: boolean;
  images?: number;
  /** Days before the history anchor. */
  daysAgo: number;
}

// "Luxor" here is only a word in a title, a body and a tag, as the seed list
// asks for. It is not a city of the official dataset and is not used as one.
const LUXOR_TITLES = [
  'Three quiet mornings in Luxor',
  'What to pack for Luxor in winter',
  'Luxor on a small budget',
  'The best light for photos in Luxor',
  'Luxor with children',
  'A slow day on the Luxor west bank',
  'Where we ate in Luxor',
  'Luxor by bicycle',
  'First time in Luxor: our mistakes',
  'Luxor after sunset',
  'A short guide to Luxor temples',
];
const LUXOR_AUTHORS = [
  'V1',
  'V2',
  'V3',
  'V4',
  'V5',
  'V6',
  'V7',
  'U1',
  'U2',
  'U4',
  'U7',
];
// Likes + comments of P4 to P14. P13 and P14 tie and differ only in date.
const LUXOR_SCORES = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
const FANS = ['U1', 'U2', 'U7', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7'];

const COMMENT_BODIES = [
  'Thank you, this helped us plan.',
  'We did the same last spring and loved it.',
  'How long did you stay?',
  'Great photos and clear advice.',
  'Saved for our next trip.',
];

const POSTS: readonly PostSpec[] = [
  {
    seedId: 'P1',
    author: 'U1',
    title: 'Notes for a weekend in Cairo',
    body: 'A first draft: the places I want to write about, in no order yet.',
    tags: ['egypt', 'cairo'],
    draft: true,
    images: 1,
    daysAgo: 2,
  },
  {
    seedId: 'P2',
    author: 'U1',
    title: 'Sailing the Nile at sunset',
    body:
      'We took a small boat an hour before sunset. The wind drops, the city ' +
      'gets quiet, and the water turns gold. Bring a jacket and some cash.',
    tags: ['egypt', 'nile'],
    images: 2,
    daysAgo: 3,
  },
  {
    seedId: 'P3',
    author: 'U2',
    title: 'How I plan a long trip',
    body: 'I start with the days I cannot move, then fill in the rest slowly.',
    tags: ['planning'],
    daysAgo: 4,
  },
  ...LUXOR_TITLES.map((title, index) => ({
    seedId: `P${index + 4}`,
    author: LUXOR_AUTHORS[index],
    title,
    body:
      'Luxor rewards an early start. Walk while it is cool, rest at noon, and ' +
      'go out again when the light is soft.',
    tags: ['luxor', 'egypt'],
    daysAgo: index + 5,
  })),
  {
    seedId: 'P15',
    author: 'U5',
    title: 'A rainy weekend in Paris',
    body: 'Museums in the morning, a long lunch, and a walk between showers.',
    tags: ['paris'],
    daysAgo: 17,
  },
  {
    seedId: 'U6 post',
    author: 'U6',
    title: 'Travelling light to London',
    body: 'One small bag, good shoes and a rain jacket were enough for a week.',
    tags: ['london', 'packing'],
    daysAgo: 18,
  },
];

async function ensurePost(ctx: EvalContext, spec: PostSpec): Promise<string> {
  const author = ctx.actor(spec.author);
  const posts = ctx.model(Post);
  const find = () =>
    posts
      .findOne({
        authorId: new Types.ObjectId(author.userId),
        title: spec.title,
      })
      .lean<Stored<Post>>()
      .exec();
  let post = await find();
  if (!post) {
    await ctx.get(PostsService).create(author, {
      title: spec.title,
      body: spec.body,
      tags: spec.tags,
      status: spec.draft ? PostStatus.DRAFT : PostStatus.PUBLISHED,
    });
    post = await find();
    if (!post) throw new Error(`Post ${spec.seedId} was not created`);
    // The service dates a post now; the list needs different dates.
    const at = new Date(ctx.daysAgo(spec.daysAgo).getTime() + 9 * 3_600_000);
    await posts.collection.updateOne(
      { _id: post._id },
      { $set: { createdAt: at, ...(spec.draft ? {} : { publishedAt: at }) } },
    );
  }
  const postId = String(post._id);

  const images = await ctx
    .model(MediaMetadata)
    .countDocuments({ targetType: MediaTargetType.POST, targetId: post._id })
    .exec();
  for (let n = images; n < (spec.images ?? 0); n++) {
    const file =
      n % 2 === 0
        ? upload(`post-${n + 1}.jpg`, drawJpeg(n + 4))
        : upload(`post-${n + 1}.png`, drawPng(n + 4));
    await ctx.get(PostsService).addImage(postId, author, file);
  }
  return postId;
}

async function ensureLike(
  ctx: EvalContext,
  postId: string,
  user: string,
): Promise<void> {
  const actor = ctx.actor(user);
  const liked = await ctx.model(Like).exists({
    postId: new Types.ObjectId(postId),
    userId: new Types.ObjectId(actor.userId),
  });
  if (!liked) await ctx.get(PostsService).like(postId, actor);
}

async function ensureComment(
  ctx: EvalContext,
  postId: string,
  user: string,
  body: string,
): Promise<string> {
  const actor = ctx.actor(user);
  const find = () =>
    ctx
      .model(Comment)
      .findOne({
        postId: new Types.ObjectId(postId),
        authorId: new Types.ObjectId(actor.userId),
        body,
      })
      .lean<Stored<Comment>>()
      .exec();
  let comment = await find();
  if (!comment) {
    await ctx.get(CommentsService).create(postId, actor, body);
    comment = await find();
  }
  if (!comment) throw new Error(`The comment of ${user} was not created`);
  return String(comment._id);
}

export interface BlogIds {
  posts: Map<string, string>;
  comments: Map<string, string>;
}

/** P1 to P15, the post of U6, and the comments and likes on them. */
export async function seedBlog(ctx: EvalContext): Promise<BlogIds> {
  const ids: BlogIds = { posts: new Map(), comments: new Map() };
  for (const spec of POSTS) {
    ids.posts.set(spec.seedId, await ensurePost(ctx, spec));
  }

  for (const [index, score] of LUXOR_SCORES.entries()) {
    const seedId = `P${index + 4}`;
    const postId = blogId(ids.posts, seedId);
    const fans = FANS.filter((fan) => fan !== LUXOR_AUTHORS[index]);
    const likes = Math.ceil(score / 2);
    for (const fan of fans.slice(0, likes)) await ensureLike(ctx, postId, fan);
    for (let n = 0; n < score - likes; n++) {
      await ensureComment(ctx, postId, fans[n], COMMENT_BODIES[n]);
    }
  }

  const p2 = blogId(ids.posts, 'P2');
  await ensureLike(ctx, p2, 'U2');
  const comments = [
    ['C1', 'U2', 'We did this last year. The sunset was unreal.'],
    ['U5 comment', 'U5', 'Which pier did you start from?'],
    ['C2', 'V1', 'Cheap boats here, write to me for a discount!'],
    ['C3', 'V2', 'This post is a copy of another blog.'],
  ] as const;
  for (const [seedId, user, body] of comments) {
    const commentId = await ensureComment(ctx, p2, user, body);
    ids.comments.set(seedId, commentId);
  }

  for (const spec of POSTS) {
    const id = blogId(ids.posts, spec.seedId);
    const post = await ctx.model(Post).findById(id).lean<Post>().exec();
    ctx.out.add(
      spec.seedId,
      `${spec.author}, ${spec.draft ? 'draft' : 'published'} post`,
      `"${spec.title}", score ${post?.interactionScore ?? 0}, id ${id}`,
    );
  }
  for (const [seedId, user] of comments) {
    ctx.out.add(
      seedId,
      `Comment by ${user} on P2`,
      `id ${blogId(ids.comments, seedId)}`,
    );
  }
  return ids;
}

function blogId(ids: ReadonlyMap<string, string>, seedId: string): string {
  const id = ids.get(seedId);
  if (id === undefined) throw new Error(`${seedId} has not been seeded yet`);
  return id;
}

/** REP1 to REP4 and the MOD1 and LOG1 rows. */
export async function seedModeration(
  ctx: EvalContext,
  blog: BlogIds,
  reviewId: string,
  itineraryId: string,
): Promise<void> {
  const reports = [
    {
      seedId: 'REP1',
      user: 'V4',
      targetType: ContentType.POST,
      targetId: blogId(blog.posts, 'P5'),
      reason: ReportReason.MISINFORMATION,
      what: 'post P5',
    },
    {
      seedId: 'REP2',
      user: 'V5',
      targetType: ContentType.COMMENT,
      targetId: blogId(blog.comments, 'C2'),
      reason: ReportReason.SPAM,
      what: 'comment C2',
    },
    {
      seedId: 'REP3',
      user: 'V6',
      targetType: ContentType.REVIEW,
      targetId: reviewId,
      reason: ReportReason.INAPPROPRIATE,
      what: 'the review of V1 in RV1',
    },
    {
      seedId: 'REP4',
      user: 'V7',
      targetType: ContentType.ITINERARY,
      targetId: itineraryId,
      reason: ReportReason.SPAM,
      what: 'itinerary I7',
    },
  ];
  for (const { seedId, user, targetType, targetId, reason, what } of reports) {
    const actor = ctx.actor(user);
    const find = () =>
      ctx
        .model(Report)
        .findOne({
          reporterId: new Types.ObjectId(actor.userId),
          targetType,
          targetId: new Types.ObjectId(targetId),
        })
        .lean<Stored<Report>>()
        .exec();
    let report = await find();
    if (!report) {
      await ctx.get(ModerationService).report(actor, {
        targetType,
        targetId,
        reason,
        details: 'Please check this.',
      });
      report = await find();
    }
    if (!report) throw new Error(`Report ${seedId} was not created`);
    ctx.out.add(
      seedId,
      `${user} reported ${what}`,
      `${report.status}, id ${String(report._id)}`,
    );
  }
  ctx.out.add('MOD1', 'Not reported', 'post P6 and comment C3 (rows above)');
  const actions = await ctx.model(AuditLog).countDocuments().exec();
  ctx.out.add('LOG1', 'Admin actions in the audit log', String(actions));
}
