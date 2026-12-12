import json
import unittest
from publish import index

class IndexTests(unittest.TestCase):
    def setUp(self):
        self.issue = dict(number=5, state='open', user={'login':'contributor'},
                          comments=0, labels=[],
                          body='### GitHub\r\nhttps://github.com/owner/analysis\r\n\r\n'
                               '### Target\nHIP54677\n\n### Summary\nFirst line\nSecond line')

    def test_only_unique_public_studies(self):
        issue = self.issue
        issues = [dict(issue, pull_request={}), dict(issue, state='closed'),
                  dict(issue, labels=[dict(name='hidden')]),
                  dict(issue, body=issue['body'].replace('github.com','invalid.example')),
                  dict(issue, body='Unrelated bug report'), issue, dict(issue, number=6)]
        rows = index(issues, lambda n: [])
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]['summary'],'First line\nSecond line')
        self.assertEqual(rows[0]['star'],'HIP54677')
        self.assertEqual(rows[0]['id'],'github-issue-5')

    def test_reviews_are_bound_to_their_issue(self):
        review = dict(kind='review', study='github-issue-5', stance='unclear',
                      method='Used a separate data release', finding='Insufficient data to replicate',
                      source='https://seti.berkeley.edu/')
        def comment(packet):
            return dict(id=52,user={'login':'reviewer'},body='```json\n'+json.dumps(packet)+'\n```')
        issue = dict(self.issue, comments=4)
        rows = index([issue], lambda n: [
            comment(dict(review,study='github-issue-6')),comment(dict(review,kind='receipt')),
            comment(review),comment(review)])
        self.assertEqual([r['kind'] for r in rows],['study','review'])
        self.assertEqual(rows[1]['study'],rows[0]['id'])

    def test_unbound_null_result(self):
        issue = dict(self.issue, body='### GitHub\nhttps://github.com/owner/analysis\n\n### Summary\n无检出')
        row, = index([issue], lambda n: [])
        self.assertNotIn('star',row)
        self.assertEqual(row['summary'],'无检出')
