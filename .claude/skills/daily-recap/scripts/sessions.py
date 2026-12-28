#!/usr/bin/env python3
"""Print what happened in this project's Claude Code sessions on one day.

Usage: python3 -I sessions.py [YYYY-MM-DD] [--project-dir DIR]

The date is in local time and defaults to today. For each session that has a
message that day it prints the session id, its time span, every prompt the user
typed and the last few longer replies from Claude (where outcomes are usually
summed up). Sidechain (subagent) messages and tool results are skipped.
"""
import argparse
import datetime as dt
import glob
import json
import os
import re

MAX_PROMPT = 500
MAX_REPLY = 1500
LAST_REPLIES = 3


def project_dir(cwd):
    return os.path.expanduser('~/.claude/projects/' + re.sub(r'[^A-Za-z0-9]', '-', cwd))


def local_time(stamp):
    return dt.datetime.fromisoformat(stamp.replace('Z', '+00:00')).astimezone()


def text_of(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return ' '.join(
            part.get('text', '') for part in content
            if isinstance(part, dict) and part.get('type') == 'text'
        )
    return ''


def is_typed_prompt(text):
    if not text.strip():
        return False
    if text.startswith('<command-name>'):
        return True
    return not text.startswith('<')


def read_session(path, day):
    prompts, replies, times = [], [], []
    with open(path, encoding='utf-8') as handle:
        for line in handle:
            try:
                entry = json.loads(line)
            except ValueError:
                continue
            stamp = entry.get('timestamp')
            if not stamp or entry.get('isSidechain') or entry.get('isMeta'):
                continue
            when = local_time(stamp)
            if when.date() != day:
                continue
            message = entry.get('message') or {}
            if entry.get('type') == 'user':
                content = message.get('content')
                if isinstance(content, list) and any(
                    isinstance(p, dict) and p.get('type') == 'tool_result' for p in content
                ):
                    continue
                text = text_of(content)
                if is_typed_prompt(text):
                    prompts.append((when, text))
                    times.append(when)
            elif entry.get('type') == 'assistant':
                text = text_of(message.get('content'))
                times.append(when)
                if len(text) > 200:
                    replies.append(text)
    return prompts, replies, times


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('date', nargs='?', default=dt.date.today().isoformat())
    parser.add_argument('--project-dir', default=project_dir(os.getcwd()))
    args = parser.parse_args()
    day = dt.date.fromisoformat(args.date)

    found = []
    for path in glob.glob(os.path.join(args.project_dir, '*.jsonl')):
        if dt.date.fromtimestamp(os.path.getmtime(path)) < day:
            continue
        prompts, replies, times = read_session(path, day)
        if prompts:
            found.append((min(times), max(times), path, prompts, replies))

    print(f'Date: {day.isoformat()} ({day.strftime("%A, %B %-d, %Y")})')
    print(f'Project transcripts: {args.project_dir}')
    print(f'Sessions with prompts that day: {len(found)}')
    for start, end, path, prompts, replies in sorted(found):
        session = os.path.basename(path).removesuffix('.jsonl')
        print(f'\n===== Session {session} · {start:%I:%M %p} – {end:%I:%M %p}')
        print('--- Prompts')
        for when, text in prompts:
            print(f'{when:%I:%M %p} | {text[:MAX_PROMPT].replace(chr(10), " ")}')
        print('--- Last replies')
        for text in replies[-LAST_REPLIES:]:
            print(text[:MAX_REPLY])
            print('--')


if __name__ == '__main__':
    main()
