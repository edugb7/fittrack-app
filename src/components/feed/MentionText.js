import React from 'react';
import { Text } from 'react-native';

/**
 * Comment text with @mentions highlighted.
 *
 * <p>Mentions are stored as plain {@code @username} inside the comment body, so
 * they survive any editor and need no schema change. This renders them as a
 * distinct token the reader can recognise at a glance.</p>
 *
 * <p>The pattern is anchored to the start of the string or to whitespace before
 * the {@code @}: without that, the "@" inside an email address would be
 * highlighted as a mention.</p>
 */
const MENTION_PATTERN = /(^|\s)@([a-zA-Z0-9._-]{2,30})/g;

/** Splits a comment into plain text and mention segments. */
export function parseMentions(text) {
  const source = String(text || '');
  const segments = [];
  let lastIndex = 0;

  MENTION_PATTERN.lastIndex = 0;
  let match = MENTION_PATTERN.exec(source);
  while (match) {
    const [full, prefix, username] = match;
    const start = match.index + prefix.length;

    if (start > lastIndex) {
      segments.push({ type: 'text', value: source.slice(lastIndex, start) });
    }
    segments.push({ type: 'mention', value: `@${username}`, username });
    lastIndex = start + full.length - prefix.length;

    match = MENTION_PATTERN.exec(source);
  }

  if (lastIndex < source.length) {
    segments.push({ type: 'text', value: source.slice(lastIndex) });
  }
  return segments;
}

/** Every username mentioned in a text, without duplicates. */
export function mentionedUsernames(text) {
  const found = new Set();
  parseMentions(text).forEach((segment) => {
    if (segment.type === 'mention') found.add(segment.username.toLowerCase());
  });
  return [...found];
}

export default function MentionText({ text, style, mentionStyle, onPressMention, numberOfLines }) {
  const segments = parseMentions(text);

  if (segments.length === 0) {
    return <Text style={style} numberOfLines={numberOfLines}>{text}</Text>;
  }

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((segment, index) => (
        segment.type === 'mention' ? (
          <Text
            key={`m-${index}`}
            style={mentionStyle}
            onPress={onPressMention ? () => onPressMention(segment.username) : undefined}
            suppressHighlighting={false}
          >
            {segment.value}
          </Text>
        ) : (
          <Text key={`t-${index}`}>{segment.value}</Text>
        )
      ))}
    </Text>
  );
}
