from bisect import bisect_left


def solve(heights):
    # tops[k] = the shortest top box of any rising stack of k + 1 boxes seen so far.
    tops = []
    for h in heights:  # read each height once
        k = bisect_left(tops, h)  # strictly taller: an equal height replaces, never extends
        if k == len(tops):
            tops.append(h)
        else:
            tops[k] = h
    return len(tops)
